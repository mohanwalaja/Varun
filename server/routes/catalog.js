import express from 'express';
import { all, get, insert, remove, update } from '../db/index.js';
import { asyncHandler, badRequest, notFound } from '../lib/http.js';
import { requireAdmin, requireEditor, logActivity, clientIp } from '../lib/auth.js';
import { buildGallery, listDesigns, loadOccasion } from '../services/posters.js';
import { runSiteImport, storeUploadedLogo } from '../services/siteImport.js';
import { decodeDataUrl, dimensions, sniff } from '../lib/imageProbe.js';
import { listPosts } from '../services/publisher.js';

const router = express.Router();

const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
/** The same festival can be known from its canonical date and its year table. */
function dedupeByDate(list) {
  const seen = new Set();
  return list.filter((item) => {
    const key = `${item.id}|${String(item.date).slice(0, 10)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
const arr = (v) => {
  if (Array.isArray(v)) return v;
  try {
    const p = JSON.parse(v || '[]');
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
};

// ── Services (imported from astrosivam.com) ─────────────────────────────────
router.get('/services', asyncHandler(async (req, res) => {
  const rows = await all('SELECT * FROM services ORDER BY sort_order, name');
  const includeInactive = req.query.all === '1';
  res.json({
    services: rows
      .filter((r) => includeInactive || Number(r.is_active) === 1)
      .map((r) => ({
        ...r,
        features: arr(r.features),
        benefits: arr(r.benefits),
        plans: arr(r.plans),
        keywords: arr(r.keywords),
        hashtags: arr(r.hashtags),
        marketing_angles: arr(r.marketing_angles),
        is_active: Number(r.is_active) === 1,
        is_free: Number(r.is_free) === 1,
      })),
  });
}));

router.get('/services/:slug', asyncHandler(async (req, res) => {
  const row = await get('SELECT * FROM services WHERE slug = ? OR id = ?', [req.params.slug, Number(req.params.slug) || 0]);
  if (!row) throw notFound('Service not found');
  res.json({
    service: {
      ...row,
      features: arr(row.features),
      benefits: arr(row.benefits),
      plans: arr(row.plans),
      keywords: arr(row.keywords),
      hashtags: arr(row.hashtags),
      marketing_angles: arr(row.marketing_angles),
    },
  });
}));

router.patch('/services/:id', requireEditor, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await get('SELECT * FROM services WHERE id = ?', [id]);
  if (!existing) throw notFound('Service not found');
  const allow = ['name', 'short_name', 'eyebrow', 'summary', 'description', 'price_label', 'service_url', 'cta', 'promo', 'is_active', 'sort_order'];
  const jsonFields = ['features', 'benefits', 'plans', 'keywords', 'hashtags', 'marketing_angles'];
  const data = {};
  for (const k of allow) if (req.body[k] !== undefined) data[k] = req.body[k];
  for (const k of jsonFields) if (req.body[k] !== undefined) data[k] = JSON.stringify(arr(req.body[k]));
  if (req.body.price_usd !== undefined) data.price_usd = req.body.price_usd === '' ? null : Number(req.body.price_usd);
  if (req.body.price_inr !== undefined) data.price_inr = req.body.price_inr === '' ? null : Number(req.body.price_inr);
  data.updated_at = nowIso();
  data.source_hash = null; // manual edit: the next import may overwrite it
  await update('services', data, 'id = ?', [id]);
  await logActivity(req.user.id, 'services.updated', `service ${id}`, clientIp(req));
  res.json({ ok: true });
}));

router.post('/services', requireAdmin, asyncHandler(async (req, res) => {
  const { name, slug, summary, service_url, description } = req.body || {};
  if (!name || !service_url) throw badRequest('Name and official service URL are required');
  const derived = (slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const id = await insert('services', {
    slug: derived,
    name,
    category: 'report',
    summary: summary || null,
    description: description || null,
    features: JSON.stringify(arr(req.body.features)),
    benefits: JSON.stringify([]),
    plans: JSON.stringify([]),
    service_url,
    keywords: JSON.stringify([]),
    hashtags: JSON.stringify([]),
    marketing_angles: JSON.stringify([]),
    sort_order: 100,
    is_active: 1,
    created_at: nowIso(),
    imported_at: nowIso(),
  });
  res.status(201).json({ id });
}));

// ── Festivals & special days ────────────────────────────────────────────────
router.get('/festivals', asyncHandler(async (req, res) => {
  const { kind, year } = req.query;
  const rows = await all('SELECT * FROM festivals ORDER BY month, COALESCE(calendar_date, \'\'), sort_order');
  let dates = [];
  if (year) {
    dates = await all('SELECT * FROM festival_dates WHERE year = ?', [Number(year)]);
  } else {
    dates = await all('SELECT * FROM festival_dates');
  }
  const byFestival = new Map();
  for (const d of dates) {
    if (!byFestival.has(d.festival_id)) byFestival.set(d.festival_id, []);
    byFestival.get(d.festival_id).push(d);
  }
  const out = rows
    .filter((r) => Number(r.is_active) === 1 && (!kind || r.kind === kind || (kind === 'special' && (r.kind === 'international' || r.kind === 'observance'))))
    .map((r) => ({
      ...r,
      greetings: arr(r.greetings),
      themes: arr(r.themes),
      hashtags: arr(r.hashtags),
      palette: arr(r.palette),
      is_verified: Number(r.is_verified) === 1,
      dates: (byFestival.get(r.id) || []).sort((a, b) => a.year - b.year),
    }));
  res.json({ festivals: out });
}));

router.get('/festivals/:id', asyncHandler(async (req, res) => {
  const row = await get('SELECT * FROM festivals WHERE id = ? OR slug = ?', [Number(req.params.id) || 0, req.params.id]);
  if (!row) throw notFound('Occasion not found');
  const dates = await all('SELECT * FROM festival_dates WHERE festival_id = ? ORDER BY year', [row.id]);
  res.json({
    festival: { ...row, greetings: arr(row.greetings), themes: arr(row.themes), hashtags: arr(row.hashtags), palette: arr(row.palette), dates },
  });
}));

router.post('/festivals', requireEditor, asyncHandler(async (req, res) => {
  const { name, month, day, kind = 'custom', region, description, calendarDate } = req.body || {};
  if (!name) throw badRequest('Name is required');
  const monthNum = Number(month);
  if (!(monthNum >= 1 && monthNum <= 12)) throw badRequest('Month must be 1–12');
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 120);
  const clash = await get('SELECT id FROM festivals WHERE slug = ?', [slug]);
  if (clash) throw badRequest('An occasion with that name already exists');
  const id = await insert('festivals', {
    slug,
    name,
    local_name: req.body.local_name || null,
    kind,
    region: region || null,
    month: monthNum,
    day: day ? Number(day) : null,
    calendar_date: calendarDate || null,
    description: description || null,
    greetings: JSON.stringify(arr(req.body.greetings)),
    themes: JSON.stringify(arr(req.body.themes)),
    hashtags: JSON.stringify(arr(req.body.hashtags)),
    palette: JSON.stringify(arr(req.body.palette)),
    is_verified: 1,
    verified_by: req.user.name,
    verified_at: nowIso(),
    created_at: nowIso(),
  });
  await logActivity(req.user.id, 'festivals.created', name, clientIp(req));
  res.status(201).json({ id });
}));

router.patch('/festivals/:id', requireEditor, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await get('SELECT * FROM festivals WHERE id = ?', [id]);
  if (!existing) throw notFound('Occasion not found');
  const data = { updated_at: nowIso() };
  for (const k of ['name', 'local_name', 'kind', 'region', 'description', 'date_rule']) {
    if (req.body[k] !== undefined) data[k] = req.body[k];
  }
  for (const k of ['month', 'day', 'is_active', 'is_verified', 'is_lunar']) {
    if (req.body[k] !== undefined) data[k] = Number(req.body[k]);
  }
  if (req.body.calendar_date !== undefined) data.calendar_date = req.body.calendar_date || null;
  for (const k of ['greetings', 'themes', 'hashtags', 'palette']) {
    if (req.body[k] !== undefined) data[k] = JSON.stringify(arr(req.body[k]));
  }
  if (req.body.is_verified) {
    data.verified_by = req.user.name;
    data.verified_at = nowIso();
  }
  await update('festivals', data, 'id = ?', [id]);
  await logActivity(req.user.id, 'festivals.updated', `festival ${id}`, clientIp(req));
  res.json({ ok: true });
}));

router.post('/festivals/:id/dates', requireEditor, asyncHandler(async (req, res) => {
  const festivalId = Number(req.params.id);
  const { year, date, region, note, source, isVerified = false } = req.body || {};
  if (!year || !date) throw badRequest('Year and date are required');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw badRequest('Date must be YYYY-MM-DD');
  const existing = await get('SELECT id FROM festival_dates WHERE festival_id = ? AND year = ? AND COALESCE(region, \'\') = ?', [festivalId, Number(year), region || '']);
  const payload = {
    calendar_date: date,
    region: region || null,
    note: note || null,
    source: source || 'Admin verified',
    is_verified: isVerified ? 1 : 0,
  };
  if (existing) await update('festival_dates', payload, 'id = ?', [existing.id]);
  else await insert('festival_dates', { festival_id: festivalId, year: Number(year), ...payload, created_at: nowIso() });
  await logActivity(req.user.id, 'festivals.date_saved', `festival ${festivalId} ${year}`, clientIp(req));
  res.json({ ok: true });
}));

router.delete('/festivals/:id', requireAdmin, asyncHandler(async (req, res) => {
  await remove('festivals', 'id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
}));

// ── Design library ──────────────────────────────────────────────────────────
router.get('/designs', asyncHandler(async (_req, res) => {
  const designs = await listDesigns();
  const families = [];
  const seen = new Set();
  for (const d of designs) {
    if (seen.has(d.family)) continue;
    seen.add(d.family);
    families.push({ slug: d.family, name: d.spec?.familyName || d.family.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), order: d.familyOrder });
  }
  res.json({ designs, families, count: designs.length });
}));

router.get('/designs/gallery', asyncHandler(async (req, res) => {
  const type = String(req.query.type || 'service');
  const id = Number(req.query.id);
  const format = String(req.query.format || 'ig_portrait');
  if (!id) throw badRequest('id is required');
  const brand = await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1');
  const { occasion, scenes } = await buildGallery({ occasionType: type, occasionId: id, format, brand });
  res.json({
    occasion: {
      id: occasion.id,
      type: occasion.type,
      name: occasion.name,
      slug: occasion.slug,
      summary: occasion.summary || occasion.description || '',
      localName: occasion.local_name || null,
      priceLabel: occasion.price_label || null,
      serviceUrl: occasion.service_url || null,
      hashtags: occasion.hashtags || [],
    },
    format,
    count: scenes.length,
    concepts: scenes,
  });
}));

// ── Import (website refresh) ────────────────────────────────────────────────
router.post('/import/site', requireAdmin, asyncHandler(async (req, res) => {
  const result = await runSiteImport({ mode: req.body?.mode === 'manual' ? 'manual' : 'auto', userId: req.user.id });
  await logActivity(req.user.id, 'import.site', `services found ${result.report.services.found}`, clientIp(req));
  res.json(result);
}));

router.get('/import/runs', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM import_runs ORDER BY id DESC LIMIT 20');
  res.json({ runs: rows.map((r) => ({ ...r, report: r.report ? JSON.parse(r.report) : null })) });
}));

router.get('/import/snapshot', asyncHandler(async (_req, res) => {
  const services = await all('SELECT slug, name, summary, price_label, service_url FROM services ORDER BY sort_order');
  const brand = await get('SELECT brand_name, website, logo_path, logo_source_url, logo_sha256, address, email FROM brand_profile ORDER BY id LIMIT 1');
  const lastRun = await get('SELECT * FROM import_runs ORDER BY id DESC LIMIT 1');
  res.json({ services, brand, lastRun: lastRun ? { ...lastRun, report: lastRun.report ? JSON.parse(lastRun.report) : null } : null });
}));

/** Manual logo upload — the original file is stored unchanged. */
router.post('/brand/logo', requireAdmin, asyncHandler(async (req, res) => {
  const { dataUrl, filename = 'logo.png' } = req.body || {};
  if (!dataUrl) throw badRequest('Upload the logo file as a data URL');
  const { buffer, mime } = decodeDataUrl(dataUrl, 8 * 1024 * 1024);
  if (!sniff(buffer)) throw badRequest('That file is not a recognised image (PNG, JPG, WEBP or SVG)');
  const ext = mime.includes('svg') ? '.svg' : filename.toLowerCase().endsWith('.jpg') || mime.includes('jpeg') ? '.jpg' : filename.toLowerCase().endsWith('.webp') ? '.webp' : '.png';
  const stored = await storeUploadedLogo(buffer, `logo${ext}`);
  const dims = dimensions(buffer);
  const brand = await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1');
  await update('brand_profile', {
    logo_path: stored.path,
    logo_source_url: 'manual-upload',
    logo_sha256: stored.sha256,
    updated_at: nowIso(),
  }, 'id = ?', [brand.id]);
  await logActivity(req.user.id, 'brand.logo_uploaded', `${stored.path} (${stored.bytes} bytes)`, clientIp(req));
  res.json({ logoPath: stored.path, sha256: stored.sha256, bytes: stored.bytes, dimensions: dims });
}));

// ── Brand profile ───────────────────────────────────────────────────────────
router.get('/brand', asyncHandler(async (_req, res) => {
  const brand = await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1');
  res.json({ brand });
}));

router.patch('/brand', requireAdmin, asyncHandler(async (req, res) => {
  const brand = await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1');
  if (!brand) throw notFound('Brand profile missing');
  const fields = [
    'brand_name', 'tagline', 'website', 'primary_color', 'secondary_color', 'accent_color',
    'ink_color', 'paper_color', 'heading_font', 'body_font', 'email', 'phone', 'address',
    'facebook_url', 'instagram_url', 'registration_info',
  ];
  const data = { updated_at: nowIso() };
  for (const f of fields) if (req.body[f] !== undefined) data[f] = req.body[f];
  await update('brand_profile', data, 'id = ?', [brand.id]);
  await logActivity(req.user.id, 'brand.updated', Object.keys(data).join(','), clientIp(req));
  res.json({ brand: await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1') });
}));

// ── Dashboard summary ───────────────────────────────────────────────────────
router.get('/dashboard', asyncHandler(async (_req, res) => {
  const [services, festivals, brand, designs] = await Promise.all([
    all('SELECT COUNT(*) AS n FROM services WHERE is_active = 1'),
    all("SELECT COUNT(*) AS n FROM festivals WHERE is_active = 1"),
    get('SELECT brand_name, logo_path, logo_source_url, logo_sha256, website FROM brand_profile ORDER BY id LIMIT 1'),
    all('SELECT COUNT(*) AS n FROM design_styles WHERE is_active = 1'),
  ]);
  const posts = await listPosts({ limit: 200 });
  const now = new Date();
  const upcoming = (await all("SELECT * FROM festivals WHERE is_active = 1 AND calendar_date IS NOT NULL AND calendar_date >= ? ORDER BY calendar_date LIMIT 6", [now.toISOString().slice(0, 10)])).map((f) => ({
    id: f.id, name: f.name, date: f.calendar_date, kind: f.kind, isVerified: Number(f.is_verified) === 1,
  }));
  const upcomingDates = await all('SELECT fd.*, f.name, f.kind FROM festival_dates fd JOIN festivals f ON f.id = fd.festival_id WHERE fd.calendar_date >= ? ORDER BY fd.calendar_date LIMIT 8', [now.toISOString().slice(0, 10)]);
  res.json({
    counts: {
      services: Number(services[0]?.n || 0),
      festivals: Number(festivals[0]?.n || 0),
      designs: Number(designs[0]?.n || 0),
      scheduled: posts.filter((p) => p.status === 'scheduled').length,
      published: posts.filter((p) => ['published', 'partial'].includes(p.status)).length,
      drafts: posts.filter((p) => p.status === 'draft').length,
      failed: posts.filter((p) => p.status === 'failed').length,
    },
    brand,
    upcoming: dedupeByDate([
      ...upcoming.map((u) => ({ id: u.id, name: u.name, date: u.date, kind: u.kind, verified: u.isVerified })),
      ...upcomingDates.map((d) => ({ id: d.festival_id, name: d.name, date: d.calendar_date, kind: d.kind, verified: Number(d.is_verified) === 1, region: d.region })),
    ]).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 8),
    recentPosts: posts.slice(0, 5),
  });
}));

router.get('/activity', requireAdmin, asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 100');
  res.json({ activity: rows });
}));

/** Occasion lookup helper used by deep links: /api/catalog/occasion/service/2 */
router.get('/occasion/:type/:id', asyncHandler(async (req, res) => {
  const occasion = await loadOccasion(req.params.type, Number(req.params.id));
  res.json({ occasion });
}));

export default router;
