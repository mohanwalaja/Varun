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
  'top-right': (w, h) => ({ x: w * 0.925, y: h * 0.05, maxW: w * 0.22, maxH: h * 0.06, align: 'right' }),
  'bottom-center': (w, h) => ({ x: w / 2, y: h * 0.9, maxW: w * 0.24, maxH: h * 0.065, align: 'center' }),
  'bottom-left': (w, h) => ({ x: w * 0.075, y: h * 0.9, maxW: w * 0.2, maxH: h * 0.058, align: 'left' }),
  'bottom-right': (w, h) => ({ x: w * 0.925, y: h * 0.9, maxW: w * 0.2, maxH: h * 0.058, align: 'right' }),
  badge: (w, h) => ({ x: w / 2, y: h * 0.075, maxW: w * 0.2, maxH: h * 0.06, align: 'center', badge: true }),
  // "seal": the logo is struck as a medallion inside the reserved art window.
  seal: (w, h) => ({ x: w * 0.5, y: h * 0.055, maxW: w * 0.2, maxH: h * 0.055, align: 'center', seal: true }),
  // Printer's mark inside the top cinema bar of the cinematic concepts.
  'credit-bar': (w, h) => ({ x: w * 0.5, y: h * 0.026, maxW: w * 0.3, maxH: h * 0.044, align: 'center', creditBar: true }),
};

/** Perceived brightness of a #rrggbb colour, 0 (black) to 1 (white). */
function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '#ffffff'));
  if (!m) return 1;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrastRatio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * What is actually painted under a rectangle: mean luminance and how much it
 * varies. Reading the canvas (rather than trusting the palette) is what makes
 * the lockup legible on a photo, a dense kolam or a cinema bar alike.
 */
function sampleArea(ctx, rect) {
  const x = Math.max(0, Math.floor(rect.x));
  const y = Math.max(0, Math.floor(rect.y));
  const w = Math.floor(rect.w);
  const h = Math.floor(rect.h);
  if (w < 2 || h < 2) return null;
  try {
    const data = ctx.getImageData(x, y, w, h).data;
    let sum = 0;
    let n = 0;
    let min = 1;
    let max = 0;
    // Every 4th pixel is plenty for a luminance estimate and keeps this cheap
    // on the 20 concurrent gallery canvases.
    for (let i = 0; i < data.length; i += 16) {
      const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255].map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      sum += l; n += 1; min = Math.min(min, l); max = Math.max(max, l);
    }
    return n ? { mean: sum / n, spread: max - min } : null;
  } catch {
    // A canvas that has drawn a cross-origin image is tainted and cannot be
    // read; fall back to the palette decision below.
    return null;
  }
}

/** Baseline and horizontal anchor for the provisional wordmark in a slot. */
function wordmarkAnchor(box, h, size) {
  const align = box.align === 'right' ? 'right' : box.align === 'center' ? 'center' : 'left';
  let y;
  if (box.creditBar) y = h * 0.032;                    // centre of the cinema bar
  else if (box.seal) y = h * 0.135;                    // hangs under the medallion
  else if (box.badge) y = h * 0.108;                   // hangs under the badge
  else if (box.y < h * 0.5) y = h * 0.045;             // top band
  // Every layout prints the website line at ~0.955 of the height, so a bottom
  // lockup goes below it, in the margin, instead of on top of it.
  else y = h - (size || 20) * 0.85;
  return { align, y };
}

/**
 * Where the lockup will land, measured without drawing anything. Decorations
 * use it to keep clear (the cinematic bar prints the lockup inside itself, so
 * it must never be covered).
 */
function logoGeometry(scene, w, h) {
  const box = (LOGO_BOXES[scene.logo?.placement] || LOGO_BOXES['bottom-center'])(w, h);
  if (scene.logo?.path) {
    return { x: box.x, y: box.y, w: box.maxW, h: box.maxH, slot: true };
  }
  const size = Math.max(11, h * 0.019);
  const tw = measureWordmark(scene, size);
  const { align, y } = wordmarkAnchor(box, h, size);
  const x = align === 'right' ? box.x - tw : align === 'center' ? box.x - tw / 2 : box.x;
  return { x: x - size * 0.5, y: y - size * 1.15, w: tw + size, h: size * 2.1 };
}

/** Width of the provisional wordmark at a given size, without a live context. */
function measureWordmark(scene, size) {
  const label = String(scene.brandName || 'ASTRO SIVAM');
  // Cinzel uppercase runs close to 0.72em per glyph with 0.2em tracking.
  return label.length * size * 0.72 + label.length * size * 0.2;
}

/**
 * Draw the official logo at its true aspect ratio (never stretched or redrawn).
 * If the studio has no logo file yet, a typeset wordmark is used and clearly
 * marked as a placeholder in the UI — no fake logo artwork is invented.
 *
 * Both branches measure the pixels underneath the lockup and add a plate only
 * when the background would actually swallow it. That is why the same poster
 * works on a marble page, a night sky and a sunrise gradient.
 */
async function drawLogo(ctx, scene, palette, w, h) {
  const box = (LOGO_BOXES[scene.logo?.placement] || LOGO_BOXES['bottom-center'])(w, h);
  const img = scene.logo?.path ? await loadImage(scene.logo.path) : null;

  if (img && img.width > 0) {
    const ratio = img.width / img.height;
    let dh = box.maxH;
    let dw = dh * ratio;
    if (dw > box.maxW) { dw = box.maxW; dh = dw / ratio; }
    const x = box.align === 'center' ? box.x - dw / 2 : box.align === 'right' ? box.x - dw : box.x;
    const y = box.y;
    ctx.save();
    ctx.globalAlpha = scene.logo?.opacity ?? 1;
    if (box.seal) { ringPlate(ctx, box.x, y + dh / 2, Math.max(dw, dh) * 0.62, palette, w, 0.9, true); }
    if (box.badge) { ringPlate(ctx, box.x, y + dh / 2, Math.max(dw, dh) * 0.72, palette, w, 0.92, false); }
    const sample = sampleArea(ctx, { x: x - w * 0.014, y: y - dh * 0.26, w: dw + w * 0.028, h: dh * 1.52 });
    if (box.creditBar || needsPlate(sample, true)) {
      const plate = plateColour(sample, palette);
      roundRect(ctx, x - w * 0.014, y - dh * 0.24, dw + w * 0.028, dh * 1.48, dh * 0.3);
      ctx.fillStyle = plate.fill;
      ctx.fill();
    }
    ctx.drawImage(img, x, y, dw, dh);
    ctx.restore();
    return { x, y, w: dw, h: dh };
  }

  const size = Math.max(11, h * 0.019);
  const label = String(scene.brandName || 'ASTRO SIVAM');
  const tracking = size * 0.2;
  const anchor = wordmarkAnchor(box, h, size);
  ctx.save();
  ctx.font = canvasFont('cinzel', size, 700);
  const tw = measure(ctx, label, tracking);
  const wordX = anchor.align === 'right' ? box.x - tw : anchor.align === 'center' ? box.x - tw / 2 : box.x;
  const wordY = anchor.y;
  const plateH = size * 2.1;
  const plate = { x: wordX - size * 0.55, y: wordY - size * 1.2, w: tw + size * 1.1, h: plateH };
  const sample = sampleArea(ctx, plate);
  const onDark = sample ? sample.mean < 0.42 : luminance(palette.bg1) < 0.42;
  const ink = onDark ? '#FFFFFF' : '#141414';
  const inkLum = onDark ? 1 : 0.02;
  const contrast = sample ? contrastRatio(inkLum, sample.mean) : 21;
  const busy = sample ? sample.spread > 0.34 : false;
  if (sample && (contrast < 4.5 || busy)) {
    // A soft plate in the *opposite* tone guarantees contrast without hiding
    // the design: it is a shade of the poster's own field, not a sticker.
    roundRect(ctx, plate.x, plate.y, plate.w, plate.h, plateH / 2);
    ctx.fillStyle = onDark ? 'rgba(8,9,12,0.72)' : 'rgba(255,253,248,0.78)';
    ctx.fill();
    ctx.strokeStyle = onDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.10)';
    ctx.lineWidth = Math.max(1, w * 0.0012);
    ctx.stroke();
  }
  ctx.fillStyle = rgba(ink, 0.96);
  drawTracked(ctx, label, anchor.align === 'center' ? box.x : wordX, wordY + size * 0.35, tracking, anchor.align);
  if (box.seal || box.badge) {
    // Ring the slot so the lockup reads as an intentional seal on the artwork.
    ctx.beginPath();
    ctx.arc(box.x, wordY + size * 0.35 - size * 0.8, size * 2.4, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(onDark ? '#FFFFFF' : palette.accent, 0.42);
    ctx.lineWidth = Math.max(1, w * 0.0013);
    ctx.stroke();
  }
  ctx.restore();
  return { x: wordX, y: wordY, w: tw, h: size, wordmark: true, plate: sample && (contrast < 4.5 || busy) ? plate : null };
}

/** Whether a slot needs a contrasting plate to stay legible. */
function needsPlate(sample, isImage) {
  if (!sample) return true;
  const light = contrastRatio(0.9, sample.mean);
  const dark = contrastRatio(0.05, sample.mean);
  return Math.max(light, dark) < (isImage ? 2.4 : 3) || sample.spread > 0.34;
}

/** Plate colour for an image lockup: the tone that the sample is *not*. */
function plateColour(sample, palette) {
  if (!sample) return { fill: rgba(palette.bg1, 0.9) };
  if (sample.mean > 0.45) return { fill: 'rgba(255,253,248,0.88)' };
  return { fill: 'rgba(8,9,12,0.66)' };
}

/** Concentric ring used by the seal and badge lockups. */
function ringPlate(ctx, cx, cy, r, palette, w, alpha, dashed) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = rgba(palette.bg1, alpha);
  ctx.fill();
  ctx.strokeStyle = rgba(palette.accent, 0.8);
  ctx.lineWidth = Math.max(1.2, w * 0.0018);
  ctx.stroke();
  if (dashed) {
    ctx.setLineDash?.([w * 0.006, w * 0.006]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.16, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(palette.accent, 0.42);
    ctx.stroke();
    ctx.setLineDash?.([]);
  }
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

  // 4. decorative layer (frames, ornaments, rules) behind the copy and logo.
  //    The logo box is part of the guide so a decoration can keep clear of it.
  const logoBox = logoGeometry(scene, w, h);
  ctx.save();
  paintDecorations(ctx, spec.deco, { ...guide, logoBox, rnd, scene: { ...scene, styleNo: String((scene.styleNo || 1)).padStart(2, '0'), bullets: scene.bulletList || [] } }, palette);
  ctx.restore();

  // 5. type
  paintLayout(ctx, spec.layout, scene, spec, palette, w, h);

  // 6. official logo
  const drawnLogo = opts.withLogo === false ? null : await drawLogo(ctx, scene, palette, w, h);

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
  return { guide, logoBox: drawnLogo };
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
