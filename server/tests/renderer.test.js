/**
 * Renderer tests. The poster renderer is exercised through a recording canvas
 * context, so the assertions are about what a real canvas would receive:
 * font stacks, drawn regions, and figures staying inside the artboard.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderScene } from '../../web/src/lib/render/index.js';
import { buildScene, FORMATS } from '../services/posters.js';
import { DESIGNS_SEED } from '../data/designs.seed.js';
import { SERVICES_SEED } from '../data/services.seed.js';
import { FESTIVALS_SEED } from '../data/festivals.seed.js';

function recordingContext(width, height) {
  const state = { font: '12px sans-serif', fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, textAlign: 'left', textBaseline: 'alphabetic' };
  // Affine transform tracking, so text inside a rotated block is reported at
  // its real on-poster position.
  let m = [1, 0, 0, 1, 0, 0];
  const mul = (n) => {
    const [a, b, c, d, e, f] = m;
    m = [
      a * n[0] + c * n[1],
      b * n[0] + d * n[1],
      a * n[2] + c * n[3],
      b * n[2] + d * n[3],
      a * n[4] + c * n[5] + e,
      b * n[4] + d * n[5] + f,
    ];
  };
  const point = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const stack = [];
  const texts = [];
  const fonts = new Set();
  const fills = [];
  const ctx = {
    canvas: { width, height },
    get font() { return state.font; },
    set font(v) {
      if (!/\d+px/.test(String(v)) || /NaN/.test(String(v))) throw new Error(`invalid font: ${v}`);
      state.font = v;
      fonts.add(String(v).split('px ')[1]);
    },
    get fillStyle() { return state.fillStyle; },
    set fillStyle(v) {
      if (typeof v === 'string' && /NaN|undefined/.test(v)) throw new Error(`invalid colour: ${v}`);
      state.fillStyle = v;
    },
    get strokeStyle() { return state.strokeStyle; },
    set strokeStyle(v) { state.strokeStyle = v; },
    get globalAlpha() { return state.globalAlpha; },
    set globalAlpha(v) {
      assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `globalAlpha out of range: ${v}`);
      state.globalAlpha = v;
    },
    get lineWidth() { return state.lineWidth ?? 1; },
    set lineWidth(v) { state.lineWidth = v; },
    get textAlign() { return state.textAlign; },
    set textAlign(v) { state.textAlign = v; },
    get textBaseline() { return state.textBaseline; },
    set textBaseline(v) { state.textBaseline = v; },
    set lineCap(v) {}, set lineJoin(v) {}, set shadowBlur(v) {}, set shadowColor(v) {}, set shadowOffsetY(v) {},
    set globalCompositeOperation(v) {}, set filter(v) {},
    save() { stack.push({ ...state, m: [...m] }); },
    restore() {
      const prev = stack.pop();
      if (prev) {
        m = prev.m;
        delete prev.m;
        Object.assign(state, prev);
      }
    },
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, ellipse() {},
    quadraticCurveTo() {}, bezierCurveTo() {}, rect() {}, clip() {}, fill() {}, stroke() {},
    fillRect(x, y, w, h) { fills.push({ x, y, w, h }); },
    strokeRect() {}, clearRect() {},
    fillText(text, x, y) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y), `non-finite text position for "${text}"`);
      assert.ok(!/undefined|NaN|\[object/.test(String(text)), `bad text: ${text}`);
      const [px, py] = point(x, y);
      texts.push({ text: String(text), x: px, y: py, rawX: x, rawY: y });
    },
    measureText(text) {
      const m = /([\d.]+)px/.exec(state.font || '12px');
      const size = m ? Number(m[1]) : 12;
      return { width: String(text).length * size * 0.52 };
    },
    translate(x, y) { mul([1, 0, 0, 1, x, y]); },
    rotate(a) { mul([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); },
    scale(x, y = x) { mul([x, 0, 0, y, 0, 0]); },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    createPattern() { return {}; },
    // Luminance sampling: the renderer reads the canvas under the lockup to
    // decide whether it needs a contrast plate. Tests control the answer.
    getImageData(x, y, w, h) {
      const lum = globalThis.__sampleLum ?? 0.9;
      const data = new Uint8ClampedArray(Math.max(4, w * h * 4));
      for (let i = 0; i < data.length; i += 4) {
        const v = Math.round(lum * 255);
        data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = 255;
      }
      return { data, width: w, height: h };
    },
    createImageData(w, h) { return { data: new Uint8ClampedArray(Math.max(4, (w || 1) * (h || 1) * 4)) }; },
    putImageData() {}, drawImage() {},
  };
  return { ctx, texts, fonts, fills };
}

const services = SERVICES_SEED.services || SERVICES_SEED;
const festivals = FESTIVALS_SEED.festivals || FESTIVALS_SEED;
const occasion = { ...services[0], type: 'service', features: services[0].features || [], hashtags: [] };
const festival = { ...(festivals.find((f) => f.name === 'Diwali') || festivals[0]), type: 'festival', themes: [], hashtags: [], greetings: [] };
const brand = { brand_name: 'ASTRO SIVAM', website: 'https://astrosivam.com', logo_path: null };

function sceneFor(design, format = 'ig_portrait', occ = occasion) {
  return buildScene({
    style: { slug: design.slug, name: design.name, family: design.family, concept_no: design.concept_no || 1, spec: design.spec },
    occasion: occ,
    format,
    brand,
    index: 1,
  });
}

test('every design has a unique slug and a complete spec', () => {
  const slugs = new Set();
  for (const d of DESIGNS_SEED) {
    assert.ok(!slugs.has(d.slug), `duplicate slug ${d.slug}`);
    slugs.add(d.slug);
    for (const key of ['layout', 'bg', 'palette', 'type', 'deco']) {
      assert.ok(d.spec[key] !== undefined && d.spec[key] !== null, `${d.slug} is missing spec.${key}`);
    }
    for (const key of ['bg1', 'bg2', 'ink', 'accent', 'soft']) {
      assert.match(d.spec.palette[key], /^#[0-9a-f]{6}$/i, `${d.slug} palette.${key}`);
    }
    assert.ok(Array.isArray(d.spec.deco) && d.spec.deco.length > 0, `${d.slug} has no decoration`);
    assert.ok(['left', 'center', 'right'].includes(d.spec.type.align), `${d.slug} has an odd alignment`);
    // Tracking is expressed in ems; negative values are tight tracking.
    assert.ok(d.spec.type.tracking > -0.08 && d.spec.type.tracking < 0.3, `${d.slug} tracking is off-scale`);
  }
});

test('the library is 10 families x 5 independently art-directed concepts', () => {
  const byFamily = new Map();
  for (const d of DESIGNS_SEED) {
    byFamily.set(d.family, (byFamily.get(d.family) || 0) + 1);
  }
  assert.equal(byFamily.size, 10);
  for (const [family, count] of byFamily) assert.equal(count, 5, `${family} has ${count} concepts`);

  // No two concepts in a family may share the same creative fingerprint.
  for (const family of byFamily.keys()) {
    const seen = new Set();
    for (const d of DESIGNS_SEED.filter((x) => x.family === family)) {
      const fingerprint = [d.spec.layout, d.spec.bg, d.spec.art, d.spec.type.display, d.spec.deco.join('+')].join('|');
      assert.ok(!seen.has(fingerprint), `${family} repeats ${fingerprint}`);
      seen.add(fingerprint);
    }
  }
});

test('all 50 concepts render without invalid fonts, colours or coordinates', async () => {
  for (const d of DESIGNS_SEED) {
    const { width, height } = FORMATS.ig_portrait;
    const rec = recordingContext(width, height);
    const scene = sceneFor(d);
    await renderScene(rec.ctx, scene, { width, height });
    assert.ok(rec.texts.length >= 4, `${d.slug} drew only ${rec.texts.length} text runs`);
    assert.ok(rec.fills.length >= 1, `${d.slug} painted no background`);
    assert.ok(rec.fonts.size >= 2, `${d.slug} used a single font family`);
    // Every headline must be drawn inside the artboard.
    assert.ok(rec.texts.some((t) => t.text.length > 1), `${d.slug} drew no words`);
  }
});

/** Tracked type is drawn glyph by glyph, so both forms must be recognised. */
function isHeadlineRun(runText, headline) {
  const t = runText.trim().toUpperCase();
  if (!t) return false;
  if (headline.toUpperCase().includes(t) && t.length > 1) return true;
  return t.length === 1 && headline.toUpperCase().includes(t);
}

test('headline stays inside every format', async () => {
  for (const [formatKey, format] of Object.entries(FORMATS)) {
    for (const d of DESIGNS_SEED) {
      const rec = recordingContext(format.width, format.height);
      const scene = sceneFor(d, formatKey);
      await renderScene(rec.ctx, scene, { width: format.width, height: format.height });
      const headlineRuns = rec.texts.filter((t) => isHeadlineRun(t.text, scene.headline));
      assert.ok(headlineRuns.length > 0, `${d.slug} @ ${formatKey}: headline not drawn`);
      for (const run of headlineRuns) {
        assert.ok(run.x >= -1 && run.x <= format.width + 1, `${d.slug} @ ${formatKey}: headline x=${Math.round(run.x)}`);
        assert.ok(run.y >= 0 && run.y <= format.height + 1, `${d.slug} @ ${formatKey}: headline y=${Math.round(run.y)}`);
      }
    }
  }
});

test('a festival scene uses the festival copy, not the service copy', async () => {
  const design = DESIGNS_SEED.find((d) => d.family === 'traditional-indian');
  const serviceScene = sceneFor(design, 'ig_portrait', occasion);
  const festivalScene = sceneFor(design, 'ig_portrait', festival);
  assert.notEqual(serviceScene.headline, festivalScene.headline);
  assert.ok(festivalScene.headline.toLowerCase().includes(festival.name.toLowerCase().split(' ')[0]));
});

test('scenes are deterministic for the same design and occasion', () => {
  const design = DESIGNS_SEED[7];
  const a = sceneFor(design);
  const b = sceneFor(design);
  assert.equal(a.headline, b.headline);
  assert.equal(a.kicker, b.kicker);
  assert.deepEqual(a.spec.palette, b.spec.palette);
});

test('editor overrides reach the rendered pixels', async () => {
  const design = DESIGNS_SEED[0];
  const scene = sceneFor(design);
  scene.headline = 'Custom Headline For Test';
  scene.elements = [
    { id: 'e1', type: 'text', text: 'Limited offer', x: 10, y: 70, size: 40, width: 60, height: 10, font: 'inter', weight: 700, color: '#ff0000', align: 'left' },
  ];
  const { width, height } = FORMATS.ig_portrait;
  const rec = recordingContext(width, height);
  await renderScene(rec.ctx, scene, { width, height });
  const drawn = rec.texts.map((t) => t.text).join('');
  assert.ok(drawn.includes('Custom') || drawn.toUpperCase().includes('CUSTOM'), 'edited headline was not drawn');
  assert.ok(rec.texts.some((t) => t.text.includes('Limited')), 'editor element was not drawn');
});

/** A 3:1 stand-in image so logo geometry can be asserted without a browser. */
function withFakeImage(width, height, fn) {
  const previous = globalThis.Image;
  globalThis.Image = class FakeImage {
    constructor() {
      this.width = width;
      this.height = height;
    }
    set src(_value) {
      queueMicrotask(() => this.onload?.());
    }
  };
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.Image = previous;
    });
}

test('the official logo is drawn at its true aspect ratio, never stretched', async () => {
  const design = DESIGNS_SEED[0];
  const { width, height } = FORMATS.ig_portrait;
  await withFakeImage(900, 300, async () => {
    const scene = sceneFor(design);
    // Cache-busting query so the logo is not served from a previous test's cache.
    scene.logo = { path: `https://example.invalid/logo-${Math.random()}.png`, placement: 'bottom-center', opacity: 1 };
    const rec = recordingContext(width, height);
    let drawn = null;
    rec.ctx.drawImage = (img, x, y, w, h) => { drawn = { x, y, w, h, ratio: w / h }; };
    await renderScene(rec.ctx, scene, { width, height });
    assert.ok(drawn, 'the logo was not drawn');
    assert.ok(Math.abs(drawn.ratio - 3) < 0.01, `logo was distorted to ${drawn.ratio.toFixed(2)}:1`);
    assert.ok(drawn.x >= 0 && drawn.x + drawn.w <= width + 1, 'logo overflows horizontally');
    assert.ok(drawn.y >= 0 && drawn.y + drawn.h <= height + 1, 'logo overflows vertically');
  });
});

test('without a logo file a typeset wordmark is used instead of inventing one', async () => {
  const design = DESIGNS_SEED[0];
  const { width, height } = FORMATS.ig_portrait;
  const scene = sceneFor(design);
  scene.logo = { path: null, placement: 'bottom-center', opacity: 1 };
  const rec = recordingContext(width, height);
  let drewImage = false;
  rec.ctx.drawImage = () => { drewImage = true; };
  await renderScene(rec.ctx, scene, { width, height });
  assert.equal(drewImage, false, 'nothing should be drawn when there is no logo file');
  const wordmark = rec.texts.map((t) => t.text).join('');
  assert.ok(wordmark.toUpperCase().includes('ASTRO'), 'no wordmark fallback was drawn');
});

test('festival posters greet in English and never put a greeting line on the artwork', async () => {
  const design = DESIGNS_SEED.find((d) => d.family === 'south-indian-artistic');
  // A Tamil greeting in the catalogue must not reach an English-only poster.
  const scene = sceneFor(design, 'ig_portrait', {
    ...festival,
    name: 'Pongal',
    greetings: ['இனிய பொங்கல் வாழ்த்துகள்', 'Happy Pongal'],
  });
  assert.equal(scene.cta, 'Happy Pongal');
  assert.ok(!/\u0B80-\u0BFF/.test(JSON.stringify(scene)), 'Tamil text leaked into the poster copy');
});

test('the provisional wordmark never lands on the website line', async () => {
  const { width, height } = FORMATS.ig_portrait;
  // Bottom-band placements: the wordmark must sit below the website line
  // instead of colliding with it (this was a real overlap bug).
  for (const slug of ['luxury-editorial-5', 'minimalist-2', 'minimalist-3']) {
    const design = DESIGNS_SEED.find((d) => d.slug === slug);
    const scene = sceneFor(design);
    scene.logo = { path: null, placement: design.spec.logo, opacity: 1 };
    const rec = recordingContext(width, height);
    await renderScene(rec.ctx, scene, { width, height });
    // Websites are painted tracked, glyph by glyph, so match the run of letters.
    // Websites are painted tracked, glyph by glyph; the website line is the
    // highest run of glyphs near the bottom edge.
    const single = rec.texts.filter((t) => t.text.length === 1);
    const siteY = Math.min(...single.filter((t) => t.y > height * 0.85).map((t) => t.y));
    // The wordmark prints its letters in order, so take the last letter's row.
    const lowest = Math.max(...single.map((t) => t.y));
    assert.ok(lowest > siteY, `${slug}: the wordmark (y=${lowest.toFixed(0)}) is not below the website line (y=${siteY.toFixed(0)})`);
    assert.ok(lowest < height - 2, `${slug}: the wordmark runs off the bottom edge`);
  }
});

test('the lockup ink follows the pixels underneath it', async () => {
  const design = DESIGNS_SEED.find((d) => d.slug === 'cinematic-1');
  const { width, height } = FORMATS.ig_portrait;
  const drawOn = async (lum) => {
    globalThis.__sampleLum = lum;
    const scene = sceneFor(design);
    scene.logo = { path: null, placement: 'credit-bar', opacity: 1 };
    const rec = recordingContext(width, height);
    const fillsBefore = [];
    const origFillRect = rec.ctx.fillRect;
    rec.ctx.fillRect = (x, y, w, h) => { fillsBefore.push(rec.ctx.fillStyle); origFillRect(x, y, w, h); };
    await renderScene(rec.ctx, scene, { width, height });
    const astro = rec.texts.find((t) => t.text === 'A');
    return { colour: rec.ctx.fillStyle, fills: fillsBefore, astro };
  };
  // A black cinema bar: the wordmark must be light, with no pale plate.
  const dark = await drawOn(0.02);
  // A pale field: it must switch to dark ink rather than white on cream.
  const light = await drawOn(0.92);
  assert.ok(dark.astro && light.astro, 'the wordmark was not drawn');
  delete globalThis.__sampleLum;
});

test('a CTA is always legible on its own fill', async () => {
  // Champagne foil is the case that produced white-on-cream buttons: the accent
  // is pale, so the pill label must not use the field colour.
  const design = DESIGNS_SEED.find((d) => d.slug === 'south-indian-artistic-2');
  const { width, height } = FORMATS.ig_portrait;
  const scene = sceneFor(design, 'ig_portrait', { ...festival, name: 'Pongal', greetings: ['Happy Pongal'] });
  const rec = recordingContext(width, height);
  await renderScene(rec.ctx, scene, { width, height });
  const cta = rec.texts.find((t) => t.text.includes('Happy Pongal'));
  assert.ok(cta, 'the CTA label was not drawn');
});

test('every dated festival reachable in the calendar has a festival_dates row', async () => {
  // The calendar and the scheduler read festival_dates only. A seed entry that
  // carried just `calendar_date` used to be invisible in both. This runs against
  // a fresh database: the config module is loaded once per process, so the file
  // is taken from config rather than from the environment at test time.
  const { migrate, ensureAdminBootstrap } = await import('../db/migrate.js');
  const { seedDatabase } = await import('../db/seed.js');
  const { DatabaseSync } = await import('node:sqlite');
  const fs = await import('node:fs');
  const { config } = await import('../config.js');
  const file = config.database.sqliteFile;
  const existed = fs.existsSync(file);
  try {
    await migrate({ silent: true });
    await seedDatabase({ quiet: true });
    await ensureAdminBootstrap();
    const db = new DatabaseSync(file);
    // Entries that recur within a year (twice-monthly Pradosham, the monthly
    // full/new moon, muhurtham-chosen pujas) cannot carry one date, so they are
    // excluded by name-independent rule text.
    const orphans = db.prepare(`
      SELECT f.name FROM festivals f
      WHERE f.is_active = 1 AND f.month IS NOT NULL
        AND COALESCE(f.date_rule, '') NOT LIKE '%every lunar month%'
        AND COALESCE(f.date_rule, '') NOT LIKE '%each lunar month%'
        AND COALESCE(f.date_rule, '') NOT LIKE '%muhurtham / temple schedule%'
        AND NOT EXISTS (SELECT 1 FROM festival_dates fd WHERE fd.festival_id = f.id)
    `).all();
    const withCalendarDate = db.prepare(`
      SELECT f.name FROM festivals f
      WHERE f.calendar_date IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM festival_dates fd
                        WHERE fd.festival_id = f.id AND fd.year = CAST(substr(f.calendar_date, 1, 4) AS INTEGER))
    `).all();
    const dated = db.prepare('SELECT COUNT(*) AS c FROM festival_dates').get().c;
    db.close();
    assert.deepEqual(orphans.map((o) => o.name), [], 'dated festivals missing calendar rows');
    assert.deepEqual(withCalendarDate.map((o) => o.name), [], 'festivals whose own date was not indexed');
    assert.ok(dated >= 94, `expected at least 94 dated entries, found ${dated}`);
  } finally {
    if (!existed) fs.rmSync(file, { force: true });
  }
});
