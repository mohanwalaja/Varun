import { paintBackground } from './backgrounds.js';
import { paintArtwork } from './artwork.js';
import { paintLayout } from './layouts.js';
import { paintDecorations } from './decorations.js';
import { drawFitted, rgba, seeded, roundRect, softGlow, drawTracked, measure } from './primitives.js';
import { FONT_FAMILIES, canvasFont, fontFaceDescriptors } from '../../../../shared/fonts.js';

/**
 * The renderer turns an editable scene into a finished poster.
 *
 * Order: background → user background image (if any) → artwork → decorations
 * behind type → type layout → logo → decorations above? (never over the logo).
 * Everything is resolution independent: the same scene renders a 540 px preview
 * and a 2160 px export identically.
 */

// ── Font loading ────────────────────────────────────────────────────────────
let fontsPromise = null;
const loadedFaces = new Set();

const FAMILY_SLUGS = {
  'Playfair Display': 'playfair-display',
  'Cormorant Garamond': 'cormorant-garamond',
  Cinzel: 'cinzel',
  Marcellus: 'marcellus',
  'DM Serif Display': 'dm-serif-display',
  'Bodoni Moda': 'bodoni-moda',
  Italiana: 'italiana',
  'Great Vibes': 'great-vibes',
  Syne: 'syne',
  'Bebas Neue': 'bebas-neue',
  Anton: 'anton',
  'Archivo Black': 'archivo-black',
  Oswald: 'oswald',
  'Tenor Sans': 'tenor-sans',
  Syncopate: 'syncopate',
  'Space Grotesk': 'space-grotesk',
  Inter: 'inter',
  Montserrat: 'montserrat',
  Poppins: 'poppins',
  'Josefin Sans': 'josefin-sans',
  Outfit: 'outfit',
  Manrope: 'manrope',
  Sora: 'sora',
};

export function fontUrl(family, weight, style) {
  const slug = FAMILY_SLUGS[family];
  if (!slug) return null;
  return `/fonts/${slug}-latin-${weight}-${style}.woff2`;
}

export async function loadAllFonts() {
  if (fontsPromise) return fontsPromise;
  fontsPromise = (async () => {
    // Without the Font Loading API (or without FontFace) the faces already
    // declared in fonts.css are used as-is — never block a render on it.
    if (typeof document === 'undefined' || !document.fonts || typeof FontFace === 'undefined') return;
    const jobs = [];
    for (const face of fontFaceDescriptors()) {
      const url = fontUrl(face.family, face.weight, face.style);
      if (!url) continue;
      const key = `${face.family}|${face.weight}|${face.style}`;
      if (loadedFaces.has(key)) continue;
      const ff = new FontFace(face.family, `url("${url}") format("woff2")`, {
        weight: String(face.weight),
        style: face.style,
      });
      jobs.push(
        ff.load()
          .then((loaded) => {
            document.fonts.add(loaded);
            loadedFaces.add(key);
          })
          .catch(() => {
            /* a missing weight falls back to the stack — never blocks the render */
          }),
      );
    }
    await Promise.all(jobs);
    await document.fonts.ready;
  })();
  return fontsPromise;
}

/** Ensure only the faces a given scene needs are ready before drawing. */
export async function ensureSceneFonts(spec) {
  // Older Android WebViews ship no CSS Font Loading API. There the font files
  // are already declared by fonts.css, so the browser substitutes on first
  // paint; drawing must never be blocked by a missing API.
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return;
  await loadAllFonts();
  const fam = FONT_FAMILIES[spec?.type?.display];
  const body = FONT_FAMILIES[spec?.type?.body];
  const wants = [];
  if (fam) for (const weight of [spec.type.weight || 400]) wants.push(`${weight} 32px "${fam.name}"`);
  if (body) wants.push(`400 32px "${body.name}"`, `600 32px "${body.name}"`, `700 32px "${body.name}"`);
  await Promise.all(wants.map((f) => document.fonts.load(f).catch(() => {})));
}

// ── Image cache ─────────────────────────────────────────────────────────────
const imageCache = new Map();

export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (imageCache.has(src)) return imageCache.get(src);
  const promise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

// ── Logo ────────────────────────────────────────────────────────────────────
const LOGO_BOXES = {
  'top-center': (w, h) => ({ x: w / 2, y: h * 0.055, maxW: w * 0.26, maxH: h * 0.075, align: 'center' }),
  'top-left': (w, h) => ({ x: w * 0.075, y: h * 0.05, maxW: w * 0.22, maxH: h * 0.06, align: 'left' }),
  'bottom-center': (w, h) => ({ x: w / 2, y: h * 0.9, maxW: w * 0.24, maxH: h * 0.065, align: 'center' }),
  'bottom-left': (w, h) => ({ x: w * 0.075, y: h * 0.9, maxW: w * 0.2, maxH: h * 0.058, align: 'left' }),
  badge: (w, h) => ({ x: w / 2, y: h * 0.075, maxW: w * 0.2, maxH: h * 0.06, align: 'center', badge: true }),
};

/**
 * Draw the official logo at its true aspect ratio (never stretched or redrawn).
 * If the studio has no logo file yet, a typeset wordmark is used and clearly
 * marked as a placeholder in the UI — no fake logo artwork is invented.
 */
async function drawLogo(ctx, scene, palette, w, h) {
  const spec = LOGO_BOXES[scene.logo?.placement] || LOGO_BOXES['bottom-center'];
  const box = spec(w, h);
  const y = box.y;
  const img = scene.logo?.path ? await loadImage(scene.logo.path) : null;

  if (img && img.width > 0) {
    const ratio = img.width / img.height;
    let dh = box.maxH;
    let dw = dh * ratio;
    if (dw > box.maxW) {
      dw = box.maxW;
      dh = dw / ratio;
    }
    const x = box.align === 'center' ? box.x - dw / 2 : box.x;
    ctx.save();
    ctx.globalAlpha = scene.logo?.opacity ?? 1;
    if (box.badge) {
      ctx.beginPath();
      ctx.arc(box.x, y + dh / 2, Math.max(dw, dh) * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = rgba('#ffffff', 0.92);
      ctx.fill();
      ctx.strokeStyle = rgba(palette.accent, 0.85);
      ctx.lineWidth = Math.max(1.5, w * 0.002);
      ctx.stroke();
    }
    ctx.drawImage(img, x, y, dw, dh);
    ctx.restore();
    return { x, y, w: dw, h: dh };
  }

  // Provisional wordmark, used only until the official logo file is supplied.
  // It sits in the top-right corner (a clear zone in all twelve layouts) so it
  // can never collide with the website line or the call to action.
  const size = Math.max(11, h * 0.019);
  const label = scene.brandName || 'ASTRO SIVAM';
  ctx.save();
  ctx.font = canvasFont('cinzel', size, 700);
  ctx.fillStyle = rgba(palette.accent, 0.92);
  const tw = measure(ctx, label, size * 0.2);
  const wordX = w - w * 0.075 - tw;
  const wordY = h * 0.062;
  // A translucent lockup plate keeps the provisional wordmark readable on top
  // of borders, kolams and cinema bars without hiding the artwork.
  const plateH = size * 2.1;
  const plateX = wordX - size * 0.5;
  const plateW = tw + size;
  roundRect(ctx, plateX, wordY - size * 1.15, plateW, plateH, plateH / 2);
  ctx.fillStyle = rgba(palette.bg1, 0.72);
  ctx.fill();
  ctx.fillStyle = rgba(palette.accent, 0.98);
  drawTracked(ctx, label, wordX, wordY + size * 0.35, size * 0.2, 'left');
  ctx.restore();
  return { x: wordX, y: wordY, w: tw, h: size, wordmark: true };
}

// ── Ghost context ───────────────────────────────────────────────────────────
/**
 * A drawing-suppressing view of a context: font state and measurements are
 * real, every paint call is a no-op. Used to measure a layout before the
 * artwork and decorations are drawn underneath it.
 */
function ghostContext(ctx) {
  let state = {
    font: ctx.font, fillStyle: ctx.fillStyle, strokeStyle: ctx.strokeStyle, globalAlpha: 1,
    lineWidth: ctx.lineWidth || 1, textAlign: ctx.textAlign || 'left', textBaseline: ctx.textBaseline || 'alphabetic',
  };
  const stack = [];
  const noop = () => {};
  const measureWith = (text) => {
    const prev = ctx.font;
    ctx.font = state.font;
    const result = ctx.measureText(text);
    ctx.font = prev;
    return result;
  };
  return {
    canvas: ctx.canvas,
    get font() { return state.font; },
    set font(v) { state.font = v; },
    get fillStyle() { return state.fillStyle; },
    set fillStyle(v) { state.fillStyle = v; },
    get strokeStyle() { return state.strokeStyle; },
    set strokeStyle(v) { state.strokeStyle = v; },
    get globalAlpha() { return state.globalAlpha; },
    set globalAlpha(v) { state.globalAlpha = v; },
    get lineWidth() { return state.lineWidth; },
    set lineWidth(v) { state.lineWidth = v; },
    get textAlign() { return state.textAlign; },
    set textAlign(v) { state.textAlign = v; },
    get textBaseline() { return state.textBaseline; },
    set textBaseline(v) { state.textBaseline = v; },
    set lineCap(_v) {},
    set lineJoin(_v) {},
    set shadowBlur(_v) {},
    set shadowColor(_v) {},
    set shadowOffsetY(_v) {},
    set globalCompositeOperation(_v) {},
    set filter(_v) {},
    save() { stack.push({ ...state }); },
    restore() { const prev = stack.pop(); if (prev) state = prev; },
    measureText(text) { return measureWith(text); },
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    createPattern: () => null,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop, arcTo: noop, ellipse: noop,
    quadraticCurveTo: noop, bezierCurveTo: noop, rect: noop, fill: noop, stroke: noop, clip: noop,
    fillRect: noop, strokeRect: noop, clearRect: noop, fillText: noop, strokeText: noop,
    translate: noop, rotate: noop, scale: noop, drawImage: noop, putImageData: noop,
  };
}

// ── Main render ─────────────────────────────────────────────────────────────
/**
 * Render a scene onto a canvas context.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} scene  editable scene (see server/services/posters.js)
 * @param {{width:number,height:number}} size
 * @param {{backgroundImage?: HTMLImageElement|null, withLogo?: boolean, applyEdits?: boolean}} opts
 */
export async function renderScene(ctx, scene, size, opts = {}) {
  const spec = scene.spec;
  const w = size.width;
  const h = size.height;
  const palette = { ...spec.palette, ...(scene.paletteOverride || {}) };
  const seed = `${scene.styleSlug}:${scene.occasion?.id}:${scene.occasion?.type}`;
  const rnd = seeded(seed);

  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // 1. background construction
  paintBackground(ctx, w, h, spec, palette, seed);

  // 2. optional photographic/AI background layer
  const bgImg = opts.backgroundImage !== undefined ? opts.backgroundImage : scene.artwork?.imagePath ? await loadImage(scene.artwork.imagePath) : null;
  if (bgImg && bgImg.width) {
    const scale = Math.max(w / bgImg.width, h / bgImg.height);
    const dw = bgImg.width * scale;
    const dh = bgImg.height * scale;
    ctx.save();
    ctx.globalAlpha = scene.artwork?.opacity ?? 0.95;
    ctx.drawImage(bgImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    // Keep type legible over photography.
    ctx.fillStyle = rgba(palette.bg1, 0.35);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 3. measure the layout on a ghost context, then paint artwork and
  //    decorations *behind* the type, then paint the type for real. Without
  //    this pass a frame or brush stroke would land on top of the headline.
  const guide = paintLayout(ghostContext(ctx), spec.layout, scene, spec, palette, w, h);
  if (spec.art && scene.artwork?.blend !== 'none') {
    const box = guide.artBox || { x: w * 0.16, y: h * 0.12, w: w * 0.68, h: h * 0.34 };
    // Where the layout has no reserved art window the illustration becomes a
    // quiet watermark behind the copy rather than fighting it for attention.
    const watermark = !guide.artBox;
    ctx.save();
    ctx.globalAlpha = scene.artwork?.opacity ?? (watermark ? 0.075 : 0.92);
    paintArtwork(ctx, spec.art, box, palette, seed);
    ctx.restore();
  }

  // 4. decorative layer (frames, ornaments, rules) behind the copy and logo
  ctx.save();
  paintDecorations(ctx, spec.deco, { ...guide, rnd, scene: { ...scene, styleNo: String((scene.styleNo || 1)).padStart(2, '0'), bullets: scene.bulletList || [] } }, palette);
  ctx.restore();

  // 5. type
  paintLayout(ctx, spec.layout, scene, spec, palette, w, h);

  // 6. official logo
  const logoBox = opts.withLogo === false ? null : await drawLogo(ctx, scene, palette, w, h);

  // 7. user-added elements (poster editor: extra text/stickers)
  for (const el of scene.elements || []) {
    if (!el.visible && el.visible !== undefined) continue;
    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;
    if (el.type === 'text') {
      ctx.fillStyle = el.color || palette.ink;
      drawFitted(ctx, el.text || '', {
        x: (el.x / 100) * w,
        y: (el.y / 100) * h + (el.size || 32) * (w / 1080),
        maxWidth: ((el.width || 80) / 100) * w,
        maxHeight: (el.height || 12) / 100 * h,
        family: FONT_FAMILIES[el.font]?.stack || FONT_FAMILIES.inter.stack,
        weight: el.weight || 600,
        size: (el.size || 32) * (w / 1080),
        minSize: 10,
        lineHeight: 1.3,
        align: el.align || 'left',
        color: el.color || palette.ink,
        maxLines: 4,
      });
    } else if (el.type === 'shape') {
      ctx.fillStyle = el.color || rgba(palette.accent, 0.9);
      const x = (el.x / 100) * w;
      const y = (el.y / 100) * h;
      const ew = ((el.width || 20) / 100) * w;
      const eh = ((el.height || 2) / 100) * h;
      if (el.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(x + ew / 2, y + eh / 2, Math.min(ew, eh) / 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (el.shape === 'line') {
        ctx.fillRect(x, y, ew, Math.max(1, eh));
      } else {
        roundRect(ctx, x, y, ew, eh, el.radius || 0);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  ctx.restore();
  return { guide, logoBox };
}

/** Render to an offscreen canvas and return it (for previews and exports). */
export async function renderToCanvas(scene, { width, height, scale = 1, backgroundImage = undefined, withLogo = true } = {}) {
  await ensureSceneFonts(scene.spec);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((width || scene.width) * scale);
  canvas.height = Math.round((height || scene.height) * scale);
  const ctx = canvas.getContext('2d');
  await renderScene(ctx, scene, { width: canvas.width, height: canvas.height }, { backgroundImage, withLogo });
  return canvas;
}

export async function renderToDataUrl(scene, { width, height, scale = 1, type = 'image/png', quality = 0.92, backgroundImage = undefined } = {}) {
  const canvas = await renderToCanvas(scene, { width, height, scale, backgroundImage });
  return canvas.toDataURL(type, quality);
}

/** Small helper used by the gallery to warm its render queue. */
export function sceneNeedsFonts(spec) {
  return Boolean(FONT_FAMILIES[spec?.type?.display]);
}
