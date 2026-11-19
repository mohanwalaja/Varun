import { all, get, insert, update } from './index.js';
import { SERVICES_SEED, BRAND_SEED } from '../data/services.seed.js';
import { FESTIVALS_SEED } from '../data/festivals.seed.js';
import { DESIGNS_SEED, DESIGN_FAMILIES } from '../data/designs.seed.js';

const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/**
 * Idempotent seed. Website-imported fields are never overwritten once an import
 * has marked a service with a source_hash, so a restart cannot undo a refresh.
 */
export async function seedDatabase({ quiet = false } = {}) {
  const log = quiet ? () => {} : console.log;
  const counts = { services: 0, festivals: 0, designs: 0, brand: false };

  // Brand profile
  const brand = await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1');
  if (!brand) {
    await insert('brand_profile', { ...BRAND_SEED, created_at: nowIso() });
    counts.brand = true;
    log('[seed] brand profile created');
  }

  // Services
  for (const s of SERVICES_SEED) {
    const existing = await get('SELECT id, source_url FROM services WHERE slug = ?', [s.slug]);
    if (existing) continue;
    await insert('services', {
      slug: s.slug,
      name: s.name,
      short_name: s.short_name || null,
      category: s.category || 'report',
      eyebrow: s.eyebrow || null,
      summary: s.summary || null,
      description: s.description || null,
      features: JSON.stringify(s.features || []),
      benefits: JSON.stringify(s.benefits || []),
      price_label: s.price_label || null,
      price_usd: s.price_usd ?? null,
      price_inr: s.price_inr ?? null,
      plans: JSON.stringify(s.plans || []),
      service_url: s.service_url,
      cta: s.cta || null,
      promo: s.promo || null,
      keywords: JSON.stringify(s.keywords || []),
      hashtags: JSON.stringify(s.hashtags || []),
      marketing_angles: JSON.stringify(s.marketing_angles || []),
      sort_order: s.sort_order ?? 100,
      is_active: 1,
      is_free: s.is_free ?? 0,
      source_url: s.source_url || s.service_url,
      imported_at: nowIso(),
      created_at: nowIso(),
    });
    counts.services += 1;
  }
  log(`[seed] services: ${counts.services} added`);

  // Festivals + their year dates
  for (const f of FESTIVALS_SEED) {
    const existing = await get('SELECT id FROM festivals WHERE slug = ?', [f.slug]);
    if (existing) continue;
    const id = await insert('festivals', {
      slug: f.slug,
      name: f.name,
      local_name: f.local_name || null,
      kind: f.kind,
      region: f.region || null,
      month: f.month,
      day: f.day ?? null,
      calendar_date: f.calendar_date || null,
      date_rule: f.date_rule || null,
      is_lunar: f.is_lunar ? 1 : 0,
      is_floating: f.is_floating ? 1 : 0,
      description: f.description || null,
      greetings: JSON.stringify(f.greetings || []),
      themes: JSON.stringify(f.themes || []),
      hashtags: JSON.stringify(f.hashtags || []),
      palette: JSON.stringify(f.palette || []),
      is_verified: f.is_verified ? 1 : 0,
      is_active: 1,
      sort_order: f.sort_order ?? 100,
      created_at: nowIso(),
    });
    // A festival's own calendar_date is a real, dated entry even when the seed
    // lists no `dates` array. Without this row the entry was invisible to the
    // year calendar and the scheduler, which read festival_dates only.
    const years = new Map();
    for (const d of f.dates || []) years.set(String(d.year), d);
    if (f.calendar_date) {
      const year = String(f.calendar_date).slice(0, 4);
      if (!years.has(year)) years.set(year, { year: Number(year), date: f.calendar_date, source: 'Seeded from the festival calendar' });
    }
    for (const d of years.values()) {
      await insert('festival_dates', {
        festival_id: id,
        year: d.year,
        calendar_date: d.date,
        region: d.region || f.region || null,
        note: d.note || null,
        source: d.source || 'Seeded from published panchangam calendars',
        is_verified: 0,
        created_at: nowIso(),
      });
    }
    counts.festivals += 1;
  }
  log(`[seed] festivals: ${counts.festivals} added`);

  // Design library
  const familyOrder = new Map(DESIGN_FAMILIES.map((f, i) => [f.slug, i + 1]));
  for (const d of DESIGNS_SEED) {
    const existing = await get('SELECT id, spec FROM design_styles WHERE slug = ?', [d.slug]);
    const spec = JSON.stringify({ ...d.spec, familyName: DESIGN_FAMILIES.find((f) => f.slug === d.family)?.name || d.family });
    if (existing) {
      // Keep the library in sync with the shipped specification.
      if (existing.spec !== spec) {
        await update('design_styles', { family: d.family, family_order: familyOrder.get(d.family) || 0, concept_no: d.conceptNo, name: d.name, description: d.description, spec }, 'id = ?', [existing.id]);
      }
      continue;
    }
    await insert('design_styles', {
      slug: d.slug,
      family: d.family,
      family_order: familyOrder.get(d.family) || 0,
      concept_no: d.conceptNo,
      name: d.name,
      description: d.description,
      spec,
      is_active: 1,
      created_at: nowIso(),
    });
    counts.designs += 1;
  }
  log(`[seed] designs: ${counts.designs} added (${DESIGNS_SEED.length} total in library)`);

  // Default settings
  const defaults = {
    'ai.textProvider': 'local',
    'ai.imageProvider': 'none',
    'ai.tone': 'warm, respectful, professional',
    'publish.requireConfirm': 'true',
    'brand.defaultLink': 'https://astrosivam.com',
  };
  for (const [key, value] of Object.entries(defaults)) {
    const row = await get('SELECT key FROM settings WHERE key = ?', [key]);
    if (!row) await insert('settings', { key, value, is_secret: 0, updated_at: nowIso() });
  }

  const totals = await all('SELECT (SELECT COUNT(*) FROM services) AS s, (SELECT COUNT(*) FROM festivals) AS f, (SELECT COUNT(*) FROM design_styles) AS d');
  log(`[seed] totals — services ${totals[0].s}, festivals ${totals[0].f}, designs ${totals[0].d}`);
  return counts;
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  (async () => {
    const { initDb } = await import('./index.js');
    await initDb();
    await seedDatabase();
    const { closeDb } = await import('./index.js');
    await closeDb();
  })().catch((err) => {
    console.error('[seed] failed:', err);
    process.exit(1);
  });
}
