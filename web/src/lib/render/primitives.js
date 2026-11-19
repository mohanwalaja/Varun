import { rgba, seeded, lighten, darken, mix, isLight } from './color.js';

/** Tracking-aware text width. */
export function measure(ctx, text, tracking = 0) {
  if (!text) return 0;
  const base = ctx.measureText(text).width;
  return base + tracking * Math.max(0, text.length - 1);
}

export function drawTracked(ctx, text, x, y, tracking = 0, align = 'left') {
  if (!text) return;
  if (tracking === 0) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }
  const total = measure(ctx, text, tracking);
  let startX = x;
  if (align === 'center') startX = x - total / 2;
  if (align === 'right') startX = x - total;
  ctx.textAlign = 'left';
  let cursor = startX;
  for (const ch of String(text)) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + tracking;
  }
}

/** Break text into lines that fit `maxWidth` (greedy, word-aware). */
export function wrap(ctx, text, maxWidth, tracking = 0) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let line = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${line} ${words[i]}`;
    if (measure(ctx, candidate, tracking) <= maxWidth) line = candidate;
    else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

/**
 * Draw a text block that is guaranteed to fit inside maxWidth × maxHeight:
 * shrinks the font size, then truncates with an ellipsis if still too long.
 * Returns the number of lines drawn.
 */
export function drawFitted(ctx, text, {
  x, y, maxWidth, maxHeight, family, weight = 400, italic = false,
  size, minSize = 14, lineHeight = 1.14, tracking = 0, align = 'left',
  case: textCase = 'none', color = '#000', maxLines = 4, onLine = null,
}) {
  let chosen = size;
  let lines = [];
  const applyCase = (t) => (textCase === 'upper' ? String(t).toUpperCase() : textCase === 'lower' ? String(t).toLowerCase() : t);
  const value = applyCase(text);
  for (let guard = 0; guard < 40; guard += 1) {
    ctx.font = `${italic ? 'italic ' : ''}${weight} ${Math.round(chosen)}px ${family}`;
    lines = wrap(ctx, value, maxWidth, tracking);
    const totalH = lines.length * chosen * lineHeight;
    if ((lines.length <= maxLines && totalH <= maxHeight && chosen >= minSize) || chosen <= minSize) break;
    chosen *= 0.94;
  }
  // Hard truncation if the last line still overflows the line budget.
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = `${last.replace(/[\s,;:.-]+$/, '')}…`;
  }
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${Math.round(chosen)}px ${family}`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  const lh = chosen * lineHeight;
  // `x`/`y` describe the TOP-LEFT corner of the text box; drawTracked() aligns
  // around a point and texts are drawn on an alphabetic baseline, so convert.
  const drawX = align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x;
  const firstBaseline = y + chosen * 0.78;
  lines.forEach((line, i) => {
    const yy = firstBaseline + lh * i;
    drawTracked(ctx, line, drawX, yy, tracking, align);
    if (onLine) onLine(line, yy, i);
  });
  return { lines: lines.length, size: chosen, lineHeight: lh, height: lines.length * lh, textWidth: Math.max(...lines.map((l) => measure(ctx, l, tracking)), 0) };
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function linearGradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

export function radialGradient(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  return g;
}

/** Film-grain / paper texture, drawn from a cached noise tile (cheap at any size). */
let noiseTile = null;
function getNoiseTile(alpha = 26) {
  if (noiseTile && noiseTile.alpha === alpha) return noiseTile.canvas;
  const size = 128;
  // Outside a browser (tests, server-side previews) there is no canvas element;
  // skip the texture rather than crash the whole poster.
  if (typeof document === 'undefined' || !document.createElement) return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const nctx = canvas.getContext('2d');
  const img = nctx.createImageData(size, size);
  const rnd = seeded('grain');
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rnd() * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = Math.floor(rnd() * alpha);
  }
  nctx.putImageData(img, 0, 0);
  noiseTile = { canvas, alpha };
  return canvas;
}

export function grain(ctx, w, h, alpha = 22) {
  const tile = getNoiseTile(alpha);
  if (!tile) return;
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function vignette(ctx, w, h, strength = 0.5, color = '#000000') {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(1, rgba(color, strength));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function softGlow(ctx, x, y, r, color, alpha = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function star(ctx, x, y, size, color, points = 4, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = rgba(color, alpha);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? size : size * 0.32;
    const a = (Math.PI / points) * i - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function sparkles(ctx, x, y, w, h, color, rnd, count = 18) {
  for (let i = 0; i < count; i += 1) {
    const px = x + rnd() * w;
    const py = y + rnd() * h;
    const size = 1.2 + rnd() * 3.2;
    star(ctx, px, py, size, color, 4, 0.35 + rnd() * 0.6);
  }
}

export function dots(ctx, x, y, w, h, count, color, rnd, maxR = 2.4) {
  for (let i = 0; i < count; i += 1) {
    ctx.beginPath();
    ctx.fillStyle = rgba(color, 0.15 + rnd() * 0.5);
    ctx.arc(x + rnd() * w, y + rnd() * h, 0.6 + rnd() * maxR, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Emit a colour pair derived from the scene palette (used by backgrounds). */
export function palettePair(palette) {
  const { bg1, bg2, ink, accent } = palette;
  return { bg1, bg2, ink, accent, deep: darken(bg1, 0.35), light: lighten(bg2, 0.4), isLightBg: isLight(bg1) };
}

export { rgba, seeded, lighten, darken, mix, isLight };
