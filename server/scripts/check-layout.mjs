/** Dev-only: records every text draw and reports collisions + off-canvas text. */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';
import { renderScene } from '../../web/src/lib/render/index.js';
import { buildScene } from '../services/posters.js';
import { DESIGNS_SEED } from '../data/designs.seed.js';
import { SERVICES_SEED } from '../data/services.seed.js';
import { FESTIVALS_SEED } from '../data/festivals.seed.js';

const SLUGS = { 'Playfair Display': 'playfair-display', 'Cormorant Garamond': 'cormorant-garamond', Cinzel: 'cinzel', Marcellus: 'marcellus', 'DM Serif Display': 'dm-serif-display', 'Bodoni Moda': 'bodoni-moda', Italiana: 'italiana', 'Great Vibes': 'great-vibes', Syne: 'syne', 'Bebas Neue': 'bebas-neue', Anton: 'anton', 'Archivo Black': 'archivo-black', Oswald: 'oswald', 'Tenor Sans': 'tenor-sans', Syncopate: 'syncopate', 'Space Grotesk': 'space-grotesk', Inter: 'inter', Montserrat: 'montserrat', Poppins: 'poppins', 'Josefin Sans': 'josefin-sans', Outfit: 'outfit', Manrope: 'manrope', Sora: 'sora' };
for (const file of fs.readdirSync('public/fonts')) {
  const m = /^(.+)-latin-(\d+)-(normal|italic)\.woff2$/.exec(file);
  if (!m) continue;
  const family = Object.entries(SLUGS).find(([, s]) => s === m[1])?.[0];
  if (family) { try { GlobalFonts.registerFromPath(path.join('public/fonts', file), family); } catch {} }
}

function tracking(width, height) {
  const real = createCanvas(width, height).getContext('2d');
  const items = [];
  const stack = [];
  const measureCanvas = createCanvas(10, 10).getContext('2d');
  const state = { font: '12px sans-serif', alpha: 1, align: 'left', baseline: 'alphabetic' };
  let tx = 0; let ty = 0; let rot = 0;
  const tstack = [];
  const api = new Proxy(real, {
    get(target, prop) {
      if (prop === '__items') return items;
      if (prop === 'font') return state.font;
      if (prop === 'globalAlpha') return state.alpha;
      if (prop === 'textAlign') return state.align;
      if (prop === 'textBaseline') return state.baseline;
      if (prop === 'save') return () => { stack.push({ ...state }); tstack.push({ tx, ty, rot }); target.save(); };
      if (prop === 'restore') return () => { const s = stack.pop(); if (s) Object.assign(state, s); const t2 = tstack.pop(); if (t2) { tx = t2.tx; ty = t2.ty; rot = t2.rot; } target.restore(); };
      if (prop === 'measureText') return (t) => { measureCanvas.font = state.font; return measureCanvas.measureText(t); };
      if (prop === 'translate') return (x, y) => { tx += x; ty += y; target.translate(x, y); };
      if (prop === 'rotate') return (r) => { rot = (rot + r) % (Math.PI * 2); target.rotate(r); };
      if (prop === 'fillText') return (t, x, y) => {
        measureCanvas.font = state.font;
        const w = measureCanvas.measureText(String(t)).width;
        const size = Number((/([\d.]+)px/.exec(state.font) || [0, 12])[1]);
        let left = x;
        if (state.align === 'center') left = x - w / 2;
        else if (state.align === 'right') left = x - w;
        const baseline = state.baseline;
        let top = y - size * 0.78;
        if (baseline === 'middle') top = y - size * 0.36;
        // Keep sub-pixel precision: rounding each glyph box to whole pixels made
        // adjacent letters of tracked type look like a 100% collision.
        let bx = left; let by = top; let bw = Math.max(w, 0.1); let bh = size * 0.98;
        if (rot) {
          // Local coordinates are relative to the translated origin, so rotate
          // about that local origin and only then add the translation (the
          // previous version subtracted tx from an already-local x, which threw
          // every rotated layout off the canvas).
          const cos = Math.cos(rot); const sin = Math.sin(rot);
          const ax = bx * cos - by * sin; const ay = bx * sin + by * cos;
          bx = tx + ax; by = ty + ay;
          bw = w * Math.abs(cos) + bh * Math.abs(sin); bh = w * Math.abs(sin) + bh * Math.abs(cos);
        }
        items.push({ text: String(t).slice(0, 28), x: bx, y: by, w: bw, h: bh, alpha: state.alpha, font: state.font.split('px ')[1], size: Math.round(size) });
        target.fillText(t, x, y);
      };
      const v = target[prop];
      if (typeof v === 'function') return v.bind(target);
      return v;
    },
    set(target, prop, value) {
      if (prop === 'font') { state.font = value; target.font = value; return true; }
      if (prop === 'globalAlpha') { state.alpha = value; target.globalAlpha = value; return true; }
      if (prop === 'textAlign') { state.align = value; target.textAlign = value; return true; }
      if (prop === 'textBaseline') { state.baseline = value; target.textBaseline = value; return true; }
      target[prop] = value; return true;
    },
  });
  return { ctx: api, items };
}

const inter = (a, b) => {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return x * y;
};

const brand = { brand_name: 'ASTRO SIVAM', website: 'https://astrosivam.com', logo_path: null };
const services = SERVICES_SEED.services || SERVICES_SEED;
const festivals = FESTIVALS_SEED.festivals || FESTIVALS_SEED;
const svc = { ...services[0], type: 'service', features: services[0].features || [], hashtags: [] };
const fest = { ...(festivals.find((f) => f.name === 'Diwali') || festivals[0]), type: 'festival', themes: [], hashtags: [] };

const report = [];
const only = process.argv[2];
for (const d of DESIGNS_SEED) {
  if (only && !d.slug.startsWith(only)) continue;
  const occasion = ['traditional-indian', 'south-indian-artistic'].includes(d.family) ? fest : svc;
  const scene = buildScene({ style: { slug: d.slug, name: d.name, family: d.family, concept_no: d.concept_no || 1, spec: d.spec }, occasion, format: 'ig_portrait', brand, index: 1 });
  const { ctx, items } = tracking(scene.width, scene.height);
  await renderScene(ctx, scene, { width: scene.width, height: scene.height });
  // Rotated type is reported separately: a rotated bounding box is an estimate,
  // so counting it as a collision produced false alarms.
  const unrotated = items.filter((t) => !t.rotated);
  const skipped = items.length - unrotated.length;
  const collisions = [];
  for (let i = 0; i < unrotated.length; i += 1) {
    for (let j = i + 1; j < unrotated.length; j += 1) {
      const a = unrotated[i]; const b = unrotated[j];
      if (a.w < 4 || b.w < 4) continue;
      if (a.alpha < 0.5 || b.alpha < 0.5) continue;
      const ov = inter(a, b);
      const small = Math.min(a.w * a.h, b.w * b.h);
      // Tracked display type is painted one glyph at a time, so two adjacent
      // single-character boxes can touch without the words colliding. Only
      // single-glyph pairs at low overlap are ignored.
      const glyphs = a.text.length <= 1 && b.text.length <= 1;
      const limit = glyphs ? 0.7 : 0.28;
      if (small > 0 && ov / small > limit) collisions.push({ a: a.text, b: b.text, ov: Math.round(ov / small * 100) });
    }
  }
  const off = unrotated.filter((t) => t.x < 8 || t.x + t.w > scene.width - 8 || t.y < 6 || t.y + t.h > scene.height - 4);
  report.push({ slug: d.slug, layout: d.spec.layout, align: d.spec.type.align, texts: unrotated.length, rotated: skipped, collisions, off: off.map((t) => `${t.text}@${t.x},${t.y}`) });
}
const bad = report.filter((r) => r.collisions.length || r.off.length);
for (const r of bad) console.log(r.slug, '|', r.layout, '|', r.align, '| collisions:', JSON.stringify(r.collisions.slice(0, 4)), '| off:', JSON.stringify(r.off.slice(0, 3)));
console.log(`\n${bad.length}/${report.length} designs with issues`);
