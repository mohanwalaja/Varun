import express from 'express';
import { all, get, insert, remove, update } from '../db/index.js';
import { asyncHandler, badRequest, notFound } from '../lib/http.js';
import { requireEditor, logActivity, clientIp } from '../lib/auth.js';

const router = express.Router();
const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const arr = (v) => {
  if (Array.isArray(v)) return v;
  try {
    const p = JSON.parse(v || '[]');
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
};

router.get('/', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM campaigns ORDER BY id DESC');
  const out = [];
  for (const c of rows) {
    const items = await all(
      `SELECT ci.*, pa.preview_path, pa.export_path, pa.format
         FROM campaign_items ci
         LEFT JOIN poster_assets pa ON pa.id = ci.poster_id
        WHERE ci.campaign_id = ? ORDER BY ci.id`,
      [c.id],
    );
    const posts = await all('SELECT id, status, scheduled_at, platforms FROM social_posts WHERE campaign_id = ? ORDER BY id DESC', [c.id]);
    out.push({
      ...c,
      service_ids: arr(c.service_ids),
      festival_ids: arr(c.festival_ids),
      special_ids: arr(c.special_ids),
      items: items.map((i) => ({ ...i, hashtags: arr(i.hashtags) })),
      posts: posts.map((p) => ({ ...p, platforms: arr(p.platforms) })),
    });
  }
  res.json({ campaigns: out });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const c = await get('SELECT * FROM campaigns WHERE id = ?', [Number(req.params.id)]);
  if (!c) throw notFound('Campaign not found');
  const items = await all(
    `SELECT ci.*, pa.preview_path, pa.export_path, pa.format FROM campaign_items ci
       LEFT JOIN poster_assets pa ON pa.id = ci.poster_id WHERE ci.campaign_id = ? ORDER BY ci.id`,
    [c.id],
  );
  const posts = await all('SELECT * FROM social_posts WHERE campaign_id = ? ORDER BY id DESC', [c.id]);
  res.json({
    campaign: {
      ...c,
      service_ids: arr(c.service_ids),
      festival_ids: arr(c.festival_ids),
      special_ids: arr(c.special_ids),
      items: items.map((i) => ({ ...i, hashtags: arr(i.hashtags) })),
      posts: posts.map((p) => ({ ...p, platforms: arr(p.platforms), hashtags: arr(p.hashtags) })),
    },
  });
}));

router.post('/', requireEditor, asyncHandler(async (req, res) => {
  const { name, objective, serviceIds = [], festivalIds = [], specialIds = [], startDate = null, endDate = null, notes = null } = req.body || {};
  if (!name) throw badRequest('Give the campaign a name');
  const id = await insert('campaigns', {
    name,
    objective: objective || null,
    service_ids: JSON.stringify(arr(serviceIds)),
    festival_ids: JSON.stringify(arr(festivalIds)),
    special_ids: JSON.stringify(arr(specialIds)),
    status: 'draft',
    start_date: startDate || null,
    end_date: endDate || null,
    notes,
    created_by: req.user.id,
    created_at: nowIso(),
  });
  await logActivity(req.user.id, 'campaign.created', name, clientIp(req));
  res.status(201).json({ id });
}));

router.patch('/:id', requireEditor, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const c = await get('SELECT * FROM campaigns WHERE id = ?', [id]);
  if (!c) throw notFound('Campaign not found');
  const data = { updated_at: nowIso() };
  for (const k of ['name', 'objective', 'status', 'start_date', 'end_date', 'notes']) {
    if (req.body[k] !== undefined) data[k] = req.body[k];
  }
  for (const [k, field] of [['serviceIds', 'service_ids'], ['festivalIds', 'festival_ids'], ['specialIds', 'special_ids']]) {
    if (req.body[k] !== undefined) data[field] = JSON.stringify(arr(req.body[k]));
  }
  await update('campaigns', data, 'id = ?', [id]);
  res.json({ ok: true });
}));

router.delete('/:id', requireEditor, asyncHandler(async (req, res) => {
  await remove('campaigns', 'id = ?', [Number(req.params.id)]);
  res.json({ ok: true });
}));

/** Attach a saved poster + caption to the campaign. */
router.post('/:id/items', requireEditor, asyncHandler(async (req, res) => {
  const campaignId = Number(req.params.id);
  const c = await get('SELECT * FROM campaigns WHERE id = ?', [campaignId]);
  if (!c) throw notFound('Campaign not found');
  const { posterId, occasionType, occasionId, occasionName, caption, hashtags = [], status = 'draft' } = req.body || {};
  if (!posterId) throw badRequest('posterId is required');
  const existing = await get('SELECT id FROM campaign_items WHERE campaign_id = ? AND poster_id = ?', [campaignId, Number(posterId)]);
  if (existing) {
    await update('campaign_items', {
      caption: caption || null,
      hashtags: JSON.stringify(arr(hashtags)),
      status,
      updated_at: nowIso(),
    }, 'id = ?', [existing.id]);
    return res.json({ id: existing.id, updated: true });
  }
  const id = await insert('campaign_items', {
    campaign_id: campaignId,
    poster_id: Number(posterId),
    occasion_type: occasionType || null,
    occasion_id: occasionId || null,
    occasion_name: occasionName || null,
    caption: caption || null,
    hashtags: JSON.stringify(arr(hashtags)),
    status,
    created_at: nowIso(),
  });
  await update('poster_assets', { campaign_id: campaignId, updated_at: nowIso() }, 'id = ?', [Number(posterId)]);
  res.status(201).json({ id });
}));

router.patch('/:id/items/:itemId', requireEditor, asyncHandler(async (req, res) => {
  const itemId = Number(req.params.itemId);
  const data = { updated_at: nowIso() };
  for (const k of ['caption', 'status']) if (req.body[k] !== undefined) data[k] = req.body[k];
  if (req.body.hashtags !== undefined) data.hashtags = JSON.stringify(arr(req.body.hashtags));
  await update('campaign_items', data, 'id = ?', [itemId]);
  res.json({ ok: true });
}));

router.delete('/:id/items/:itemId', requireEditor, asyncHandler(async (req, res) => {
  await remove('campaign_items', 'id = ?', [Number(req.params.itemId)]);
  res.json({ ok: true });
}));

export default router;
