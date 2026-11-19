import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { UPLOAD_DIR } from '../config.js';
import { all, get, insert, remove, update } from '../db/index.js';
import { asyncHandler, badRequest, notFound } from '../lib/http.js';
import { requireEditor, requireAuth, logActivity, clientIp } from '../lib/auth.js';
import { decodeDataUrl, dimensions, sniff } from '../lib/imageProbe.js';
import { buildScene, getPoster, resolveFormat, savePoster, updatePoster, loadOccasion } from '../services/posters.js';
import { generateCaptions, generateBackgroundImage } from '../services/ai.js';
import { rateLimit } from '../lib/rateLimit.js';
import { config } from '../config.js';

const router = express.Router();
const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

const uploadLimiter = rateLimit({ limit: 60, windowMs: 60_000, message: 'Too many uploads — wait a moment.' });
const aiLimiter = rateLimit({
  limit: config.rateLimit.generatePerMin,
  windowMs: 60_000,
  message: 'Generation is rate-limited to protect API costs. Try again in a minute.',
});

function storeBuffer(buffer, mime, prefix = 'img') {
  const ext = mime.includes('jpeg') ? '.jpg' : mime.includes('webp') ? '.webp' : mime.includes('svg') ? '.svg' : '.png';
  const sha = crypto.createHash('sha256').update(buffer).digest('hex');
  const filename = `${prefix}-${Date.now()}-${sha.slice(0, 10)}${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  return { filename, path: `/uploads/${filename}`, sha, bytes: buffer.length, ext };
}

/** Upload a rendered image (poster preview or full-resolution export). */
const UPLOAD_KINDS = new Set(['preview', 'export', 'background', 'logo', 'ai']);

router.post('/uploads', requireEditor, uploadLimiter, asyncHandler(async (req, res) => {
  const { dataUrl, kind = 'preview', posterId = null, deleteAfter = null } = req.body || {};
  if (!dataUrl) throw badRequest('No image data received');
  if (!UPLOAD_KINDS.has(kind)) throw badRequest(`Unsupported upload kind "${kind}"`);
  const { buffer, mime } = decodeDataUrl(dataUrl, 30 * 1024 * 1024);
  if (!sniff(buffer)) throw badRequest('That upload is not a recognised image');
  const stored = storeBuffer(buffer, mime, kind === 'export' ? 'poster' : 'preview');
  const dims = dimensions(buffer);
  const mediaId = await insert('media', {
    kind,
    filename: stored.filename,
    path: stored.path,
    mime,
    bytes: stored.bytes,
    width: dims.width,
    height: dims.height,
    sha256: stored.sha,
    created_by: req.user.id,
    created_at: nowIso(),
  });

  if (posterId) {
    const poster = await getPoster(Number(posterId));
    if (poster) {
      const patch = kind === 'export' ? { previewPath: poster.preview_path || stored.path } : { previewPath: stored.path };
      if (kind === 'export') patch.backgroundPath = poster.background_path;
      await update('poster_assets', {
        ...(kind === 'export' ? { export_path: stored.path } : { preview_path: stored.path }),
        updated_at: nowIso(),
      }, 'id = ?', [poster.id]);
    }
  }

  res.json({ mediaId, path: stored.path, width: dims.width, height: dims.height, bytes: stored.bytes });
}));

/** Reusable media library (AI backgrounds, uploaded art). */
router.get('/media', requireAuth, asyncHandler(async (req, res) => {
  const rows = await all('SELECT * FROM media ORDER BY id DESC LIMIT ?', [Number(req.query.limit || 60)]);
  res.json({ media: rows });
}));

router.delete('/media/:id', requireEditor, asyncHandler(async (req, res) => {
  const row = await get('SELECT * FROM media WHERE id = ?', [Number(req.params.id)]);
  if (!row) throw notFound('Media not found');
  try {
    fs.unlinkSync(path.join(UPLOAD_DIR, row.filename));
  } catch { /* already gone */ }
  await remove('media', 'id = ?', [row.id]);
  res.json({ ok: true });
}));

// ── Posters ─────────────────────────────────────────────────────────────────
router.get('/formats', asyncHandler(async (_req, res) => {
  res.json({
    formats: Object.values({
      ig_portrait: { key: 'ig_portrait', label: 'Instagram portrait', width: 1080, height: 1350 },
      ig_square: { key: 'ig_square', label: 'Instagram square', width: 1080, height: 1080 },
      fb_landscape: { key: 'fb_landscape', label: 'Facebook landscape', width: 1200, height: 630 },
      ig_story: { key: 'ig_story', label: 'Instagram story', width: 1080, height: 1920 },
    }),
  });
}));

/** Build a fresh editable scene for a design + occasion (used by "Select design"). */
router.post('/scenes', asyncHandler(async (req, res) => {
  const { occasionType, occasionId, styleSlug, format = 'ig_portrait' } = req.body || {};
  if (!occasionType || !occasionId || !styleSlug) throw badRequest('occasionType, occasionId and styleSlug are required');
  const style = await get('SELECT * FROM design_styles WHERE slug = ?', [styleSlug]);
  if (!style) throw notFound('Design concept not found');
  const occasion = await loadOccasion(occasionType, Number(occasionId));
  const brand = await get('SELECT * FROM brand_profile ORDER BY id LIMIT 1');
  const styleObj = { ...style, spec: JSON.parse(style.spec), concept_no: style.concept_no };
  const scene = buildScene({ style: { ...styleObj, family: style.family, slug: style.slug, name: style.name, concept_no: style.concept_no, spec: styleObj.spec }, occasion, format, brand, hashtags: occasion.hashtags || [] });
  res.json({ scene });
}));

router.get('/posters', requireAuth, asyncHandler(async (req, res) => {
  const rows = await all('SELECT id, title, occasion_type, occasion_id, occasion_name, style_slug, style_name, format, width, height, preview_path, export_path, campaign_id, created_at, updated_at FROM poster_assets ORDER BY id DESC LIMIT ?', [Number(req.query.limit || 60)]);
  res.json({ posters: rows });
}));

router.post('/posters', requireEditor, asyncHandler(async (req, res) => {
  const { title, occasionType, occasionId, occasionName, styleSlug, styleName, format, scene, previewPath, campaignId } = req.body || {};
  if (!scene || !occasionType || !occasionId) throw badRequest('scene, occasionType and occasionId are required');
  const poster = await savePoster({
    title: title || scene.headline,
    occasionType,
    occasionId,
    occasionName: occasionName || scene.occasion?.name || 'Occasion',
    styleSlug: styleSlug || scene.styleSlug,
    styleName: styleName || scene.styleName,
    format: format || scene.format,
    scene,
    previewPath,
    campaignId,
    userId: req.user.id,
  });
  await logActivity(req.user.id, 'poster.created', `poster ${poster.id}`, clientIp(req));
  res.status(201).json({ poster });
}));

router.get('/posters/:id', requireAuth, asyncHandler(async (req, res) => {
  const poster = await getPoster(Number(req.params.id));
  if (!poster) throw notFound('Poster not found');
  res.json({ poster });
}));

router.patch('/posters/:id', requireEditor, asyncHandler(async (req, res) => {
  const poster = await updatePoster(Number(req.params.id), req.body || {});
  res.json({ poster });
}));

router.delete('/posters/:id', requireEditor, asyncHandler(async (req, res) => {
  await remove('poster_assets', 'id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
}));

/** Duplicate a poster so a second variation keeps its own history. */
router.post('/posters/:id/duplicate', requireEditor, asyncHandler(async (req, res) => {
  const src = await getPoster(Number(req.params.id));
  if (!src) throw notFound('Poster not found');
  const poster = await savePoster({
    title: `${src.title} (copy)`,
    occasionType: src.occasion_type,
    occasionId: src.occasion_id,
    occasionName: src.occasion_name,
    styleSlug: src.style_slug,
    styleName: src.style_name,
    format: src.format,
    scene: { ...src.scene, generatedAt: new Date().toISOString() },
    previewPath: src.preview_path,
    userId: req.user.id,
  });
  res.status(201).json({ poster });
}));

// ── AI ──────────────────────────────────────────────────────────────────────
router.post('/ai/captions', requireEditor, aiLimiter, asyncHandler(async (req, res) => {
  const { occasionType, occasionId, seed = 1, link, styleSlug } = req.body || {};
  if (!occasionType || !occasionId) throw badRequest('occasionType and occasionId are required');
  const result = await generateCaptions({
    occasionType,
    occasionId: Number(occasionId),
    seed: Number(seed) || 1,
    link,
    styleSlug,
    userId: req.user.id,
  });
  res.json(result);
}));

router.get('/ai/status', asyncHandler(async (_req, res) => {
  const { getAiSettings } = await import('../services/ai.js');
  const s = await getAiSettings();
  res.json({
    textProvider: s.textProvider || 'local',
    imageProvider: s.imageProvider || 'none',
    textReady: s.textProvider === 'local' || Boolean(s.openaiKey || s.anthropicKey || s.geminiKey),
    imageReady: s.imageProvider !== 'none' && Boolean(s.openaiKey || s.stabilityKey),
    models: { text: s.openaiTextModel, image: s.openaiImageModel },
  });
}));

router.post('/ai/background', requireEditor, aiLimiter, asyncHandler(async (req, res) => {
  const { occasionType, occasionId, family, conceptName, format } = req.body || {};
  if (!occasionType || !occasionId || !family) throw badRequest('occasionType, occasionId and family are required');
  const result = await generateBackgroundImage({
    occasionType, occasionId: Number(occasionId), family, conceptName: conceptName || 'premium editorial', format, userId: req.user.id,
  });
  res.json(result);
}));

// ── Caption library ─────────────────────────────────────────────────────────
router.get('/captions', requireAuth, asyncHandler(async (req, res) => {
  const rows = await all('SELECT * FROM captions ORDER BY id DESC LIMIT ?', [Number(req.query.limit || 40)]);
  res.json({
    captions: rows.map((r) => ({ ...r, hashtags: JSON.parse(r.hashtags || '[]') })),
  });
}));

router.patch('/captions/:id', requireEditor, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const row = await get('SELECT * FROM captions WHERE id = ?', [id]);
  if (!row) throw notFound('Caption not found');
  const data = {};
  for (const k of ['facebook', 'instagram', 'short_form', 'long_form', 'headline', 'link']) {
    if (req.body[k] !== undefined) data[k] = req.body[k];
  }
  if (req.body.hashtags !== undefined) data.hashtags = JSON.stringify(req.body.hashtags || []);
  await update('captions', data, 'id = ?', [id]);
  res.json({ ok: true });
}));

export default router;
