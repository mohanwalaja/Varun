import {
  drawFitted, drawTracked, measure, roundRect, linearGradient, rgba, softGlow,
} from './primitives.js';
import { FONT_FAMILIES, canvasFont } from '../../../../shared/fonts.js';

/**
 * Twelve composition recipes. Each returns the guide object used by
 * decorations (frame, bullet start, ornament position) so decoration placement
 * follows the layout rather than being hard-coded.
 */
const fam = (key) => FONT_FAMILIES[key]?.stack || FONT_FAMILIES.inter.stack;

/**
 * Type scale for a layout. `k` lets a layout tighten the whole scale without
 * multiplying the returned object (which would be NaN).
 */
function typeStyle(spec, w, k = 1) {
  const base = Math.min(w, 1000) * 0.088 * k;
  const scale = (spec.type.scale || 1) * 1;
  return {
    displaySize: base * scale,
    kickerSize: base * 0.19,
    subSize: base * 0.235,
    bodySize: base * 0.198,
    ctaSize: base * 0.19,
    footSize: base * 0.155,
    siteSize: base * 0.165,
  };
}

function kicker(ctx, scene, spec, p, x, y, w, size, align = 'left') {
  if (!scene.kicker) return;
  ctx.fillStyle = rgba(p.accent, 0.95);
  ctx.font = canvasFont(spec.type.body, size, 600);
  drawTracked(ctx, scene.kicker.toUpperCase(), x, y, size * 0.22, align);
}

function headline(ctx, scene, spec, p, box, size, align = 'left', color = null, maxLines = 3) {
  ctx.fillStyle = color || p.ink;
  return drawFitted(ctx, scene.headline, {
    x: box.x,
    y: box.y,
    maxWidth: box.w,
    maxHeight: box.h,
    family: fam(spec.type.display),
    weight: spec.type.weight || 700,
    italic: Boolean(spec.type.italic),
    size,
    minSize: size * 0.45,
    lineHeight: 1.06,
    tracking: (spec.type.tracking || 0) * size,
    align,
    case: spec.type.case === 'upper' ? 'upper' : 'none',
    color: color || p.ink,
    maxLines,
  });
}

function sub(ctx, text, spec, p, box, size, align = 'left', color = null) {
  if (!text) return;
  ctx.fillStyle = color || rgba(p.ink, 0.82);
  drawFitted(ctx, text, {
    x: box.x,
    y: box.y,
    maxWidth: box.w,
    maxHeight: box.h,
    family: fam(spec.type.body),
    weight: 400,
    size,
    minSize: size * 0.62,
    lineHeight: 1.42,
    align,
    color: color || rgba(p.ink, 0.82),
    maxLines: 4,
  });
}

/**
 * Luminance and contrast. Buttons need to work on a marble page and on a night
 * sky, so the label colour is chosen from the fill it actually sits on rather
 * than assuming the palette's field colour is behind it.
 */
function relLum(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastOn(fill, a, b) {
  const la = relLum(a);
  const lb = relLum(b);
  if (la === null || lb === null) return 21;
  const lf = relLum(fill) ?? 0.5;
  return Math.max((Math.max(la, lf) + 0.05) / (Math.min(la, lf) + 0.05), (Math.max(lb, lf) + 0.05) / (Math.min(lb, lf) + 0.05));
}

/** The palette's own light and dark tones, used to label a filled button. */
function labelOn(p, fill) {
  const candidates = [p.bg1, p.bg2, '#FFFFFF', '#141414'].filter(Boolean);
  let best = candidates[0];
  let bestScore = -1;
  for (const c of candidates) {
    const l = relLum(c);
    if (l === null) continue;
    const lf = relLum(fill) ?? 0.5;
    const score = (Math.max(l, lf) + 0.05) / (Math.min(l, lf) + 0.05);
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return best;
}

/**
 * The CTA fill. The accent is used when the label will read on it; otherwise
 * the poster falls back to a solid tone that carries legible type — never an
 * invisible white-on-cream button.
 */
function ctaFill(p) {
  const ink = labelOn(p, p.accent);
  if (contrastOn(p.accent, ink, ink) >= 3.2) return p.accent;
  return p.ink;
}

function callToAction(ctx, scene, spec, p, box, size, align = 'left', variant = 'block') {
  const text = scene.cta;
  if (!text) return;
  ctx.font = canvasFont(spec.type.body, size, 700);
  const tw = Math.min(measure(ctx, text, size * 0.04), box.w);
  const fill = ctaFill(p);
  const onFill = labelOn(p, fill);
  const centreX = (bw, bx) => bx + bw / 2;
  ctx.fillStyle = p.accent;
  if (variant === 'pill') {
    const padX = size * 0.75;
    const bh = size * 2.05;
    const bw = Math.min(tw + padX * 2, box.w);
    const bx = align === 'center' ? box.x + box.w / 2 - bw / 2 : align === 'right' ? box.x + box.w - bw : box.x;
    roundRect(ctx, bx, box.y, bw, bh, bh / 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.fillStyle = onFill;
    ctx.font = canvasFont(spec.type.body, size * 0.92, 700);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(clip(ctx, text, bw - padX * 1.4), centreX(bw, bx), box.y + bh / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  } else if (variant === 'ghost') {
    const padX = size * 0.7;
    const bh = size * 2;
    const bw = Math.min(tw + padX * 2, box.w);
    const bx = align === 'center' ? box.x + box.w / 2 - bw / 2 : align === 'right' ? box.x + box.w - bw : box.x;
    roundRect(ctx, bx, box.y, bw, bh, size * 0.25);
    ctx.strokeStyle = rgba(p.ink, 0.55);
    ctx.lineWidth = Math.max(1.5, size * 0.035);
    ctx.stroke();
    ctx.fillStyle = p.ink;
    ctx.font = canvasFont(spec.type.body, size * 0.9, 600);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(clip(ctx, text, bw - padX * 1.2), centreX(bw, bx), box.y + bh / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  } else if (variant === 'underline') {
    ctx.fillStyle = p.accent;
    ctx.font = canvasFont(spec.type.body, size, 700);
    ctx.textAlign = align;
    ctx.fillText(clip(ctx, text, box.w), align === 'center' ? box.x + box.w / 2 : box.x, box.y + size);
    const tw2 = ctx.measureText(clip(ctx, text, box.w)).width;
    const ux = align === 'center' ? box.x + box.w / 2 - tw2 / 2 : align === 'right' ? box.x + box.w - tw2 : box.x;
    ctx.fillRect(ux, box.y + size * 1.28, tw2, Math.max(1.5, size * 0.07));
    ctx.textAlign = 'left';
  } else if (variant === 'stamp') {
    // A stamped outline block: accent rule top and bottom, no fill, so it works
    // on any field without a contrast gamble.
    const bw = Math.min(tw + size * 2.2, box.w);
    const bh = size * 2.3;
    const bx = align === 'center' ? box.x + box.w / 2 - bw / 2 : align === 'right' ? box.x + box.w - bw : box.x;
    ctx.fillStyle = rgba(p.accent, 0.9);
    ctx.fillRect(bx, box.y, bw, Math.max(1.5, size * 0.08));
    ctx.fillRect(bx, box.y + bh - Math.max(1.5, size * 0.08), bw, Math.max(1.5, size * 0.08));
    ctx.fillStyle = p.ink;
    ctx.font = canvasFont(spec.type.body, size * 0.86, 700);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(clip(ctx, text, bw - size * 1.4), centreX(bw, bx), box.y + bh / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  } else {
    ctx.font = canvasFont(spec.type.body, size, 700);
    const h = size * 2.1;
    const bw = Math.min(tw + size * 1.5, box.w);
    const bx = align === 'center' ? box.x + box.w / 2 - bw / 2 : align === 'right' ? box.x + box.w - bw : box.x;
    ctx.fillStyle = fill;
    ctx.fillRect(bx, box.y, bw, h);
    ctx.fillStyle = onFill;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(clip(ctx, text, bw - size * 1.2), centreX(bw, bx), box.y + h / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

function clip(ctx, text, maxWidth) {
  if (measure(ctx, text) <= maxWidth) return text;
  let t = String(text);
  while (t.length > 3 && measure(ctx, `${t}…`) > maxWidth) t = t.slice(0, -1);
  return `${t}…`;
}

/**
 * The proof-point strip: the real feature names the site publishes, laid out as
 * a hairline-separated list. It is what turns a handsome poster into a poster
 * that sells — and it comes from the imported catalogue, never from invented
 * copy. Returns the height it consumed so a layout can flow around it.
 */
function bodyBlock(ctx, scene, spec, p, box, size, align = 'center') {
  if (!scene.body) return 0;
  // A short rule + a paragraph is how editorial pages carry detail without
  // looking like a specification table. The copy is the real catalogue text.
  const cx = align === 'center' ? box.x + box.w / 2 : box.x;
  if (box.rule !== false) {
    ctx.fillStyle = rgba(p.accent, 0.42);
    ctx.fillRect(align === 'center' ? cx - box.w * 0.06 : box.x, box.y - size * 1.1, box.w * 0.12, Math.max(1, size * 0.05));
  }
  ctx.fillStyle = rgba(p.ink, 0.62);
  const drawn = drawFitted(ctx, scene.body, {
    x: box.x,
    y: box.y,
    maxWidth: box.w,
    maxHeight: box.h,
    family: fam(spec.type.body),
    weight: 400,
    size,
    minSize: size * 0.72,
    lineHeight: 1.62,
    align,
    color: rgba(p.ink, 0.62),
    maxLines: box.maxLines || 4,
  });
  return drawn.height;
}

function website(ctx, scene, spec, p, box, size, align = 'left') {
  if (!scene.website) return;
  ctx.fillStyle = rgba(p.ink, 0.78);
  ctx.font = canvasFont(spec.type.body, size, 600);
  drawTracked(ctx, scene.website, align === 'center' ? box.x + box.w / 2 : align === 'right' ? box.x + box.w : box.x, box.y, size * 0.08, align);
}

function footnote(ctx, scene, spec, p, box, size, align = 'left') {
  if (!scene.footNote) return;
  ctx.fillStyle = rgba(p.accent, 0.95);
  ctx.font = canvasFont(spec.type.body, size, 600);
  drawTracked(ctx, scene.footNote.toUpperCase(), align === 'center' ? box.x + box.w / 2 : box.x, box.y, size * 0.14, align);
}

export const LAYOUTS = {
  'center-stack'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w);
    const pad = w * 0.1;
    const cx = w / 2;
    const frame = { x: pad * 0.4, y: pad * 0.4, w: w - pad * 0.8, h: h - pad * 0.8 };
    const top = h * 0.2;
    kicker(ctx, scene, spec, p, cx, top, w - pad * 2, t.kickerSize, 'center');
    const hlBox = { x: pad, y: top + t.kickerSize * 1.9, w: w - pad * 2, h: h * 0.22 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'center');
    const afterHl = hlBox.y + hl.height + t.subSize * 0.9;
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: afterHl, w: w - pad * 2, h: h * 0.12 }, t.subSize, 'center');
    if (scene.body) sub(ctx, scene.body, spec, p, { x: pad, y: afterHl + t.subSize * 2.6, w: w - pad * 2, h: h * 0.1 }, t.bodySize * 0.94, 'center');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.795, w: w - pad * 2 }, t.ctaSize, 'center', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.915, w: w - pad * 2 }, t.siteSize, 'center');
    return { frame, textBand: { top: hlBox.y - t.kickerSize * 1.9, height: hl.height + t.kickerSize * 2 }, ornamentY: top - t.kickerSize * 1.3, bulletStartY: afterHl + t.subSize * 4.4 };
  },

  'bottom-block'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w);
    const pad = w * 0.085;
    const frame = { x: pad * 0.35, y: pad * 0.35, w: w - pad * 0.7, h: h - pad * 0.7 };
    const artBox = { x: w * 0.05, y: h * 0.035, w: w * 0.9, h: h * 0.36 };
    kicker(ctx, scene, spec, p, pad, h * 0.455, w - pad * 2, t.kickerSize, 'left');
    const hlBox = { x: pad, y: h * 0.49, w: w - pad * 2, h: h * 0.2 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'left');
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: hlBox.y + hl.height + t.subSize * 0.6, w: w - pad * 2, h: h * 0.12 }, t.subSize, 'left');
    footnote(ctx, scene, spec, p, { x: pad, y: h * 0.845, w: w - pad * 2 }, t.footSize, 'left');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.875, w: w - pad * 2 }, t.ctaSize * 0.9, 'left', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.955, w: w - pad * 2 }, t.siteSize * 0.9, 'left');
    return { frame, artBox, textBand: { top: h * 0.44, height: hl.height + t.kickerSize * 2.4 }, ornamentY: h * 0.455 - t.kickerSize * 2, bulletStartY: hlBox.y + hl.height + t.subSize * 4 };
  },

  'split-left'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.92);
    const pad = w * 0.075;
    const colW = w * 0.52;
    const frame = { x: pad * 0.35, y: pad * 0.35, w: w - pad * 0.7, h: h - pad * 0.7 };
    kicker(ctx, scene, spec, p, pad, h * 0.185, colW, t.kickerSize, 'left');
    const hlBox = { x: pad, y: h * 0.225, w: colW, h: h * 0.26 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'left', null, 4);
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: hlBox.y + hl.height + t.subSize * 0.8, w: colW, h: h * 0.16 }, t.subSize * 0.95, 'left');
    footnote(ctx, scene, spec, p, { x: pad, y: h * 0.78, w: colW }, t.footSize, 'left');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.82, w: colW }, t.ctaSize * 0.85, 'left', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.945, w: colW }, t.siteSize, 'left');
    return { frame, artBox: { x: w * 0.62, y: h * 0.18, w: w * 0.34, h: h * 0.42 }, textBand: { top: h * 0.17, height: hl.height + t.kickerSize * 2.2 }, ornamentY: h * 0.185 - t.kickerSize * 2, bulletStartY: h * 0.6 };
  },

  'editorial-2col'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.9);
    const pad = w * 0.07;
    const colW = (w - pad * 2 - w * 0.04) / 2;
    const frame = { x: pad * 0.4, y: pad * 0.4, w: w - pad * 0.8, h: h - pad * 0.8 };
    kicker(ctx, scene, spec, p, pad, h * 0.115, w - pad * 2, t.kickerSize, 'left');
    const hlBox = { x: pad, y: h * 0.155, w: w - pad * 2, h: h * 0.24 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize * 1.08, 'left', null, 3);
    const colTop = hlBox.y + hl.height + h * 0.06;
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: colTop, w: colW, h: h * 0.22 }, t.subSize, 'left');
    sub(ctx, scene.body, spec, p, { x: pad + colW + w * 0.04, y: colTop, w: colW, h: h * 0.22 }, t.bodySize * 0.95, 'left');
    footnote(ctx, scene, spec, p, { x: pad, y: h * 0.795, w: w - pad * 2 }, t.footSize, 'left');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.835, w: w * 0.6 }, t.ctaSize * 0.9, 'left', spec.cta);
    website(ctx, scene, spec, p, { x: w * 0.66, y: h * 0.845, w: w * 0.3 }, t.siteSize, 'right');
    return { frame, textBand: { top: h * 0.1, height: hl.height + t.kickerSize * 2.2 }, ornamentY: h * 0.115 - t.kickerSize * 1.6, bulletStartY: colTop };
  },

  'inset-frame'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.94);
    const pad = w * 0.115;
    const frame = { x: w * 0.035, y: h * 0.03, w: w * 0.93, h: h * 0.94 };
    kicker(ctx, scene, spec, p, w / 2, h * 0.16, w - pad * 2, t.kickerSize, 'center');
    const hlBox = { x: pad, y: h * 0.205, w: w - pad * 2, h: h * 0.24 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'center');
    const subEnd = hlBox.y + hl.height + t.subSize * 0.75;
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: subEnd, w: w - pad * 2, h: h * 0.14 }, t.subSize, 'center');
    // The classic editorial trick: a centred proof-point list fills the void
    // between the strapline and the price, so the eye travels the whole page.
    // The detail paragraph sits in the optical centre of the void, so the page
    // reads strapline → detail → price rather than leaving a hole.
    const bodyTop = Math.max(subEnd + t.subSize * 2.6, h * 0.4);
    bodyBlock(ctx, scene, spec, p, { x: pad + w * 0.055, y: bodyTop, w: w - (pad + w * 0.055) * 2, h: h * 0.72 - bodyTop, maxLines: 5 }, t.bodySize * 1.5, 'center');
    footnote(ctx, scene, spec, p, { x: pad, y: h * 0.75, w: w - pad * 2 }, t.footSize, 'center');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.79, w: w - pad * 2 }, t.ctaSize * 0.88, 'center', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.885, w: w - pad * 2 }, t.siteSize, 'center');
    return { frame, artBox: { x: w * 0.3, y: h * 0.025, w: w * 0.4, h: h * 0.13 }, textBand: { top: h * 0.14, height: hl.height + t.kickerSize * 2.2 }, ornamentY: h * 0.735, bulletStartY: h * 0.62 };
  },

  emblem(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.9);
    const pad = w * 0.12;
    const frame = { x: pad * 0.35, y: pad * 0.35, w: w - pad * 0.7, h: h - pad * 0.7 };
    kicker(ctx, scene, spec, p, w / 2, h * 0.21, w - pad * 2, t.kickerSize, 'center');
    const ringY = h * 0.31;
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, ringY, w * 0.145, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(p.accent, 0.8);
    ctx.lineWidth = Math.max(2, w * 0.0035);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, ringY, w * 0.175, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(p.accent, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    const hlBox = { x: pad, y: ringY + w * 0.2, w: w - pad * 2, h: h * 0.2 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'center');
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: hlBox.y + hl.height + t.subSize * 0.7, w: w - pad * 2, h: h * 0.12 }, t.subSize * 0.95, 'center');
    footnote(ctx, scene, spec, p, { x: pad, y: h * 0.795, w: w - pad * 2 }, t.footSize, 'center');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.835, w: w - pad * 2 }, t.ctaSize * 0.85, 'center', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.92, w: w - pad * 2 }, t.siteSize, 'center');
    return { frame, artBox: { x: w * 0.5 - w * 0.13, y: ringY - w * 0.13, w: w * 0.26, h: w * 0.26 }, textBand: { top: hlBox.y - t.kickerSize * 2.4, height: hl.height + t.kickerSize * 2.6 }, ornamentY: ringY + w * 0.19, bulletStartY: h * 0.7 };
  },

  'offset-grid'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.92);
    const pad = w * 0.075;
    const frame = { x: pad * 0.4, y: pad * 0.4, w: w - pad * 0.8, h: h - pad * 0.8 };
    kicker(ctx, scene, spec, p, pad + w * 0.08, h * 0.2, w * 0.7, t.kickerSize, 'left');
    const hlBox = { x: pad + w * 0.08, y: h * 0.245, w: w * 0.79, h: h * 0.24 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'left');
    sub(ctx, scene.subheadline, spec, p, { x: pad + w * 0.08, y: hlBox.y + hl.height + t.subSize * 0.8, w: w * 0.6, h: h * 0.14 }, t.subSize * 0.92, 'left');
    footnote(ctx, scene, spec, p, { x: pad + w * 0.08, y: h * 0.79, w: w * 0.6 }, t.footSize, 'left');
    callToAction(ctx, scene, spec, p, { x: pad + w * 0.08, y: h * 0.825, w: w * 0.55 }, t.ctaSize * 0.88, 'left', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.93, w: w - pad * 2 }, t.siteSize, 'left');
    return { frame, artBox: { x: w * 0.62, y: h * 0.42, w: w * 0.3, h: h * 0.28 }, textBand: { top: h * 0.185, height: hl.height + t.kickerSize * 2.2 }, ornamentY: h * 0.2 - t.kickerSize * 2, bulletStartY: h * 0.62 };
  },

  'diagonal-band'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.96);
    const pad = w * 0.08;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, h * 0.58);
    ctx.lineTo(w, h * 0.5);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = rgba(p.accent, 0.1);
    ctx.fill();
    ctx.restore();
    const frame = { x: pad * 0.35, y: pad * 0.35, w: w - pad * 0.7, h: h - pad * 0.7 };
    kicker(ctx, scene, spec, p, pad, h * 0.42, w - pad * 2, t.kickerSize, 'left');
    const hlBox = { x: pad, y: h * 0.46, w: w * 0.8, h: h * 0.24 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'left');
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: hlBox.y + hl.height + t.subSize * 0.7, w: w * 0.66, h: h * 0.14 }, t.subSize * 0.94, 'left');
    footnote(ctx, scene, spec, p, { x: pad, y: h * 0.82, w: w * 0.8 }, t.footSize, 'left');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.855, w: w * 0.6 }, t.ctaSize * 0.88, 'left', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.945, w: w - pad * 2 }, t.siteSize, 'left');
    return { frame, artBox: { x: w * 0.08, y: h * 0.03, w: w * 0.84, h: h * 0.3 }, textBand: { top: h * 0.405, height: hl.height + t.kickerSize * 2.2 }, ornamentY: h * 0.42 - t.kickerSize * 2, bulletStartY: h * 0.7 };
  },

  'strip-top-bottom'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.9);
    const pad = w * 0.08;
    const frame = { x: pad * 0.35, y: pad * 0.35, w: w - pad * 0.7, h: h - pad * 0.7 };
    kicker(ctx, scene, spec, p, w / 2, h * 0.36, w - pad * 2, t.kickerSize, 'center');
    const hlBox = { x: pad, y: h * 0.4, w: w - pad * 2, h: h * 0.22 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'center');
    const subEnd = hlBox.y + hl.height + t.subSize * 0.7;
    sub(ctx, scene.subheadline, spec, p, { x: pad + w * 0.06, y: subEnd, w: w - pad * 2 - w * 0.12, h: h * 0.12 }, t.subSize * 0.92, 'center');
    // Cinematic posters read like film credits: the proof points sit as a
    // centred credit block between the strapline and the price line.
    const bodyTop = subEnd + t.subSize * 3.1;
    bodyBlock(ctx, scene, spec, p, { x: pad + w * 0.08, y: bodyTop, w: w - (pad + w * 0.08) * 2, h: h * 0.73 - bodyTop, maxLines: 4 }, t.bodySize * 1.1, 'center');
    footnote(ctx, scene, spec, p, { x: pad, y: h * 0.78, w: w - pad * 2 }, t.footSize, 'center');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.815, w: w - pad * 2 }, t.ctaSize * 0.85, 'center', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.905, w: w - pad * 2 }, t.siteSize, 'center');
    return { frame, artBox: { x: w * 0.18, y: h * 0.05, w: w * 0.64, h: h * 0.28 }, textBand: { top: h * 0.345, height: hl.height + t.kickerSize * 2.2 }, ornamentY: h * 0.36 - t.kickerSize * 2, bulletStartY: h * 0.72 };
  },

  'floating-card'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.88);
    const cardPad = w * 0.075;
    const cardX = w * 0.065;
    const cardY = h * 0.47;
    const cardW = w * 0.87;
    const cardH = h * 0.45;
    ctx.save();
    ctx.shadowColor = rgba('#000000', 0.28);
    ctx.shadowBlur = w * 0.05;
    ctx.shadowOffsetY = w * 0.012;
    roundRect(ctx, cardX, cardY, cardW, cardH, w * 0.045);
    ctx.fillStyle = rgba(p.bg1, 0.96);
    ctx.fill();
    ctx.restore();
    const pad = cardX + cardPad;
    const frame = { x: w * 0.03, y: h * 0.28, w: w * 0.94, h: h * 0.69 };
    kicker(ctx, scene, spec, p, pad, cardY + cardPad * 1.5, cardW - cardPad * 2, t.kickerSize, 'left');
    const hlBox = { x: pad, y: cardY + cardPad * 2.1, w: cardW - cardPad * 2, h: cardH * 0.3 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize, 'left');
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: hlBox.y + hl.height + t.subSize * 0.55, w: cardW - cardPad * 2, h: cardH * 0.23 }, t.subSize * 0.9, 'left');
    callToAction(ctx, scene, spec, p, { x: pad, y: cardY + cardH - cardPad * 3.4, w: cardW - cardPad * 2 }, t.ctaSize * 0.82, 'left', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: cardY + cardH - cardPad * 1.1, w: cardW - cardPad * 2 }, t.siteSize * 0.92, 'left');
    footnote(ctx, scene, spec, p, { x: pad, y: cardY + cardH - cardPad * 1.1 - t.siteSize * 2.2, w: cardW - cardPad * 2 }, t.footSize * 0.9, 'left');
    return { frame, artBox: { x: w * 0.12, y: h * 0.08, w: w * 0.76, h: h * 0.34 }, textBand: { top: cardY + cardPad * 1.4, height: hl.height + t.kickerSize * 2.4 }, ornamentY: cardY / 2, bulletStartY: 0 };
  },

  'rotated-side'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.9);
    const frame = { x: w * 0.04, y: h * 0.03, w: w * 0.92, h: h * 0.94 };
    const spineX = w * 0.155;
    ctx.save();
    ctx.translate(spineX, h * 0.5);
    ctx.rotate(-Math.PI / 2);
    // The spine cannot wrap, so the type is scaled down until the whole word
    // fits inside the rotated column (never cropped at the poster edge).
    const spineMax = h * 0.66;
    const word = spec.type.case === 'upper' ? String(scene.headline).toUpperCase() : String(scene.headline);
    const tracking = (spec.type.tracking || 0);
    let spineSize = t.displaySize * 1.02;
    const fitFamily = fam(spec.type.display);
    for (let guard = 0; guard < 30; guard += 1) {
      ctx.font = `${spec.type.italic ? 'italic ' : ''}${spec.type.weight || 700} ${Math.round(spineSize)}px ${fitFamily}`;
      if (measure(ctx, word, tracking * spineSize) <= spineMax || spineSize < w * 0.02) break;
      spineSize *= 0.95;
    }
    ctx.beginPath();
    ctx.rect(-spineMax / 2, -w * 0.09, spineMax, w * 0.18);
    ctx.clip();
    ctx.fillStyle = p.ink;
    drawFitted(ctx, scene.headline, {
      x: -spineMax / 2, y: -w * 0.048, maxWidth: spineMax, maxHeight: w * 0.1,
      family: fam(spec.type.display), weight: spec.type.weight || 700, italic: Boolean(spec.type.italic),
      size: spineSize, minSize: spineSize * 0.98, lineHeight: 1.02,
      tracking: tracking * spineSize, align: 'center',
      case: spec.type.case === 'upper' ? 'upper' : 'none', color: p.ink, maxLines: 1,
    });
    ctx.restore();
    const pad = w * 0.29;
    const colW = w - pad - w * 0.08;
    kicker(ctx, scene, spec, p, pad, h * 0.2, colW, t.kickerSize, 'left');
    sub(ctx, scene.subheadline, spec, p, { x: pad, y: h * 0.26, w: colW, h: h * 0.26 }, t.subSize, 'left');
    sub(ctx, scene.body, spec, p, { x: pad, y: h * 0.53, w: colW, h: h * 0.16 }, t.bodySize * 0.96, 'left');
    footnote(ctx, scene, spec, p, { x: pad, y: h * 0.745, w: colW }, t.footSize, 'left');
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.785, w: colW }, t.ctaSize * 0.86, 'left', spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.925, w: colW }, t.siteSize, 'left');
    return { frame, artBox: { x: pad, y: h * 0.02, w: colW, h: h * 0.14 }, textBand: null, ornamentY: h * 0.2 - t.kickerSize * 2, bulletStartY: h * 0.62 };
  },

  'corner-anchor'(ctx, scene, spec, p, w, h) {
    const t = typeStyle(spec, w, 0.88);
    const pad = w * 0.09;
    const frame = { x: pad * 0.35, y: pad * 0.35, w: w - pad * 0.7, h: h - pad * 0.7 };
    const align = spec.type.align === 'right' ? 'right' : 'left';
    const anchorX = align === 'right' ? w - pad : pad;
    kicker(ctx, scene, spec, p, anchorX, h * 0.66, w - pad * 2, t.kickerSize, align);
    const hlBox = { x: pad, y: h * 0.7, w: w - pad * 2, h: h * 0.16 };
    const hl = headline(ctx, scene, spec, p, hlBox, t.displaySize * 0.94, align);
    const subX = align === 'right' ? w - pad - w * 0.66 : pad;
    sub(ctx, scene.subheadline, spec, p, { x: subX, y: hlBox.y + hl.height + t.subSize * 0.55, w: w * 0.66, h: h * 0.1 }, t.subSize * 0.88, align);
    callToAction(ctx, scene, spec, p, { x: pad, y: h * 0.885, w: w - pad * 2 }, t.ctaSize * 0.82, align, spec.cta);
    website(ctx, scene, spec, p, { x: pad, y: h * 0.955, w: w - pad * 2 }, t.siteSize * 0.92, align);
    return { frame, artBox: { x: w * 0.1, y: h * 0.06, w: w * 0.8, h: h * 0.5 }, textBand: { top: h * 0.645, height: hl.height + t.kickerSize * 2.2 }, ornamentY: h * 0.66 - t.kickerSize * 2, bulletStartY: 0 };
  },
};

export function paintLayout(ctx, name, scene, spec, palette, w, h) {
  const fn = LAYOUTS[name] || LAYOUTS['center-stack'];
  return fn(ctx, scene, spec, palette, w, h);
}

export const LAYOUT_KEYS = Object.keys(LAYOUTS);
