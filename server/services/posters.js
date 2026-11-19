import crypto from 'node:crypto';
import { all, get, insert, update } from '../db/index.js';
import { badRequest, notFound } from '../lib/http.js';

/**
 * Poster formats supported by the studio (brief §9).
 */
export const FORMATS = {
  ig_portrait: { key: 'ig_portrait', label: 'Instagram portrait', width: 1080, height: 1350, platform: 'instagram' },
  ig_square: { key: 'ig_square', label: 'Instagram square', width: 1080, height: 1080, platform: 'instagram' },
  fb_landscape: { key: 'fb_landscape', label: 'Facebook landscape', width: 1200, height: 630, platform: 'facebook' },
  ig_story: { key: 'ig_story', label: 'Instagram story', width: 1080, height: 1920, platform: 'instagram' },
};

export function resolveFormat(key) {
  const f = FORMATS[key];
  if (!f) throw badRequest(`Unknown poster format "${key}". Available: ${Object.keys(FORMATS).join(', ')}`);
  return f;
}

/**
 * Compact copy-pool per family so the 50 concepts read differently even when
 * the same service is promoted in every style.
 */
const HEADLINE_SHAPES = {
  'luxury-editorial': [
    '{service}',
    'A Private {service}',
    'The {service} Edition',
    '{service} — Refined',
    'Introducing {service}',
  ],
  'premium-corporate': [
    '{service}',
    'Get Your {service}',
    '{service}, Done Right',
    'Need a {service}?',
    'The Reliable {service}',
  ],
  minimalist: ['{service}', 'Simply {service}', '{service}.', 'Just {service}', '{service}'],
  'modern-geometric': ['{service}', '{service} / New', 'Bold {service}', '{service} Studio', '{service}+'],
  'traditional-indian': [
    '{service}',
    'Blessed {service}',
    'Sacred {service}',
    'Traditional {service}',
    'Divine {service}',
  ],
  'south-indian-artistic': [
    '{service}',
    'Tamil {service}',
    'Heritage {service}',
    'Classic {service}',
    'Auspicious {service}',
  ],
  cinematic: ['{service}', 'This Is {service}', '{service}: The Reading', 'One Chart. {service}', '{service}'],
  'premium-typography': ['{service}', '{service}', 'Your {service}', '{service}', 'READ {service}'],
  'three-d-graphic': ['{service}', '{service} 2.0', 'Meet {service}', '{service}, Upgraded', '{service} Live'],
  'abstract-artistic': ['{service}', '{service}', 'Inside {service}', '{service} Unfolds', '{service}'],
};

const KICKERS = {
  service: ['Vedic astrology', 'ASTRO SIVAM', 'Prepared by our priest team', 'Personalised PDF'],
  festival: ['Wishing you joy', 'Festival greetings', 'From ASTRO SIVAM', 'Celebrate with light'],
  special: ['A day to remember', 'From ASTRO SIVAM', 'With warm wishes', 'Marking the day'],
  custom: ['From ASTRO SIVAM', 'A special announcement', 'With warm wishes', 'Notice'],
};

function pick(arr, index) {
  if (!arr || !arr.length) return '';
  return arr[Math.abs(index) % arr.length];
}

/**
 * Build a fully editable poster scene. The scene is the single source of truth
 * for both the on-screen editor and the high-resolution export.
 */
export function buildScene({ style, occasion, format = 'ig_portrait', brand, index = 0, headline, subheadline, body, cta, website, logoPath, hashtags = [] }) {
  const fmt = resolveFormat(format);
  const spec = typeof style.spec === 'string' ? JSON.parse(style.spec) : style.spec;
  const family = style.family;

  const occasionName = occasion.name;
  const isService = occasion.type === 'service';
  const short = isService ? (occasion.short_name || occasionName) : occasionName;
  const shapePool = HEADLINE_SHAPES[family] || ['{service}'];
  const shape = pick(shapePool, (style.concept_no || index) - 1);
  const headlineText = headline || shape.replace('{service}', short);

  const kickerPool = isService
    ? [occasion.eyebrow || '', ...KICKERS.service]
    : KICKERS[occasion.type] || KICKERS.custom;
  const kicker = kickerPool.filter(Boolean)[Math.abs((style.concept_no || index)) % Math.max(1, kickerPool.filter(Boolean).length)] || '';

  // The strapline ends on a whole sentence where possible; the renderer shrinks
  // the type to fit, so the poster never shows an ellipsis.
  const support = isService
    ? firstSentence(occasion.summary || '', 140)
    : firstSentence(occasion.description || '', 140);

  const bulletSource = isService ? safeArray(occasion.features) : [];
  const cover = safeArray(occasion.themes);
  const bullets = isService
    ? bulletSource.slice(0, 3)
    : cover.slice(0, 3).map((t) => titleCase(t));

  const bodyText = body || bullets.map((b) => truncate(b, 62)).join(' · ');
  const priceLine = isService ? occasion.price_label || occasion.promo || '' : occasion.local_name || '';
  // The headline is the occasion; the strapline says what to do about it. A
  // festival greeting therefore goes on the CTA, never as the headline (where
  // it would simply repeat the title). Everything comes from the catalogue.
  const greeting = isService ? '' : pickEnglishGreeting(occasion.greetings);
  const ctaText = cta || (isService
    ? occasion.cta || `Explore ${short}`
    : greeting || 'Read your Rasi Palan free');

  return {
    version: 1,
    format: fmt.key,
    width: fmt.width,
    height: fmt.height,
    styleSlug: style.slug,
    styleName: style.name,
    family,
    spec,
    occasion: {
      type: occasion.type,
      id: occasion.id || null,
      name: occasionName,
      slug: occasion.slug || null,
    },
    kicker,
    headline: headlineText,
    subheadline: subheadline || support,
    body: bodyText,
    footNote: priceLine,
    cta: ctaText,
    website: website || (brand?.website || 'astrosivam.com').replace(/^https?:\/\//, '').replace(/\/$/, ''),
    hashtags: hashtags.slice(0, 6),
    // The short proof points the layouts can print as a numbered strip. Always
    // real catalogue facts (feature lines or festival themes), never invented.
    logo: { path: logoPath || brand?.logo_path || null, placement: spec.logo, opacity: 1 },
    artwork: { imagePath: null, prompt: null, provider: null, blend: spec.art ? 'procedural' : 'none', opacity: 0.95 },
    elements: [],
    brandName: brand?.brand_name || 'ASTRO SIVAM',
    generatedAt: new Date().toISOString(),
  };
}

/** Trim to a whole-word prefix of at most `max` characters. */
export function shorten(text, max) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.5 ? cut.slice(0, space) : clean.slice(0, max)).replace(/[\s,;:·-]+$/, '');
}

export function titleCase(s) {
  return String(s || '').replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

/** The English greeting from a catalogue entry (posters are English-only). */
export function pickEnglishGreeting(greetings) {
  const list = safeArray(greetings);
  const english = list.find((g) => /^[\x20-\x7E]+$/.test(String(g)) && /[a-z]/i.test(String(g)));
  return english || '';
}

/** The first complete sentence, trimmed to `max` characters without an ellipsis. */
export function firstSentence(s, max = 140) {
  const text = String(s || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  const end = text.search(/[.!?](\s|$)/);
  const sentence = end > 0 ? text.slice(0, end + 1) : text;
  if (sentence.length <= max) return sentence;
  const cut = sentence.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.5 ? cut.slice(0, space) : cut).replace(/[\s,;:·-]+$/, '');
}

export function truncate(s, n) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > n * 0.6 ? lastSpace : n).trim()}…`;
}

function safeArray(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Load an occasion (service / festival / special / custom) for poster building. */
export async function loadOccasion(type, id) {
  const normalised = type === 'special' ? 'festival' : type;
  if (!['service', 'festival', 'custom'].includes(normalised)) {
    throw badRequest(`Unknown occasion type "${type}"`);
  }
  if (normalised === 'service') {
    const row = await get('SELECT * FROM services WHERE id = ?', [id]);
    if (!row) throw notFound('Service not found');
    return { ...row, type: 'service', features: safeArray(row.features), hashtags: safeArray(row.hashtags) };
  }
  const row = await get('SELECT * FROM festivals WHERE id = ?', [id]);
  if (!row) throw notFound('Occasion not found');
  const kindType = row.kind === 'international' || row.kind === 'observance' ? 'special' : type === 'special' ? 'special' : 'festival';
  return {
    ...row,
    type: kindType,
    themes: safeArray(row.themes),
    hashtags: safeArray(row.hashtags),
    greetings: safeArray(row.greetings),
  };
}

/** All 50 design concepts, grouped for the gallery UI. */
export async function listDesigns() {
  const rows = await all('SELECT * FROM design_styles WHERE is_active = 1 ORDER BY family_order, concept_no');
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    family: r.family,
    familyOrder: r.family_order,
    conceptNo: r.concept_no,
    name: r.name,
    description: r.description,
    spec: typeof r.spec === 'string' ? JSON.parse(r.spec) : r.spec,
  }));
}

/** Build all 50 scene previews for an occasion (no rendering, pure data). */
export async function buildGallery({ occasionType, occasionId, format = 'ig_portrait', brand }) {
  const occasion = await loadOccasion(occasionType, occasionId);
  const designs = await listDesigns();
  const scenes = designs.map((d, i) =>
    ({
      style: { slug: d.slug, name: d.name, family: d.family, concept_no: d.conceptNo, spec: d.spec },
      scene: buildScene({
        style: { slug: d.slug, name: d.name, family: d.family, concept_no: d.conceptNo, spec: d.spec },
        occasion,
        format,
        brand,
        index: i,
        hashtags: occasion.hashtags || [],
      }),
      design: { slug: d.slug, name: d.name, family: d.family, conceptNo: d.conceptNo, description: d.description },
    }),
  );
  return { occasion, scenes };
}

export async function savePoster({ title, occasionType, occasionId, occasionName, styleSlug, styleName, format, scene, previewPath, backgroundPath, userId, campaignId = null }) {
  const fmt = resolveFormat(format || scene.format);
  const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const id = await insert('poster_assets', {
    title: truncate(title || `${occasionName} poster`, 180),
    occasion_type: occasionType,
    occasion_id: occasionId || null,
    occasion_name: occasionName,
    style_slug: styleSlug,
    style_name: styleName || null,
    format: fmt.key,
    width: scene.width || fmt.width,
    height: scene.height || fmt.height,
    scene: JSON.stringify(scene),
    preview_path: previewPath || null,
    background_path: backgroundPath || null,
    campaign_id: campaignId,
    created_by: userId || null,
    created_at: nowIso,
  });
  return getPoster(id);
}

export async function getPoster(id) {
  const row = await get('SELECT * FROM poster_assets WHERE id = ?', [id]);
  if (!row) return null;
  return { ...row, scene: typeof row.scene === 'string' ? JSON.parse(row.scene) : row.scene };
}

export async function updatePoster(id, patch) {
  const existing = await getPoster(id);
  if (!existing) throw notFound('Poster not found');
  const data = {};
  if (patch.scene) {
    data.scene = JSON.stringify(patch.scene);
    data.width = patch.scene.width;
    data.height = patch.scene.height;
  }
  if (patch.title) data.title = truncate(patch.title, 180);
  if (patch.previewPath !== undefined) data.preview_path = patch.previewPath;
  if (patch.backgroundPath !== undefined) data.background_path = patch.backgroundPath;
  if (patch.campaignId !== undefined) data.campaign_id = patch.campaignId;
  data.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
  await update('poster_assets', data, 'id = ?', [id]);
  return getPoster(id);
}

export function dedupeKey(parts) {
  return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}
