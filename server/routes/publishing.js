import express from 'express';
import { config } from '../config.js';
import { all, get, insert, update } from '../db/index.js';
import { asyncHandler, badRequest, notFound } from '../lib/http.js';
import { requireAuth, requireEditor, requireAdmin, logActivity, clientIp } from '../lib/auth.js';
import {
  createPost, getPostDetail, listPosts, publishPost, cancelPost, reschedulePost, deletePost, processDuePosts,
} from '../services/publisher.js';
import { overview, refreshInsights } from '../services/analytics.js';
import { rateLimit } from '../lib/rateLimit.js';

const router = express.Router();
const publishLimiter = rateLimit({
  limit: config.rateLimit.publishPerMin,
  windowMs: 60_000,
  message: 'Publishing is rate-limited. Wait a minute before trying again.',
});

router.get('/posts', requireAuth, asyncHandler(async (req, res) => {
  const { status, platform, limit } = req.query;
  const posts = await listPosts({
    status: status ? String(status).split(',') : null,
    platform: platform ? String(platform) : null,
    limit: Number(limit || 100),
  });
  res.json({ posts });
}));

router.get('/posts/:id', requireAuth, asyncHandler(async (req, res) => {
  const post = await getPostDetail(Number(req.params.id));
  if (!post) throw notFound('Post not found');
  res.json({ post });
}));

/** Create a draft or a scheduled post (does not publish). */
router.post('/posts', requireEditor, asyncHandler(async (req, res) => {
  const {
    posterId, campaignId, captionId, title, captionFacebook, captionInstagram,
    hashtags, link, platforms, postingMode, scheduledAt,
  } = req.body || {};
  const post = await createPost({
    posterId: Number(posterId),
    campaignId: campaignId ? Number(campaignId) : null,
    captionId: captionId ? Number(captionId) : null,
    title,
    captionFacebook,
    captionInstagram,
    hashtags,
    link,
    platforms,
    postingMode: postingMode || 'publish',
    scheduledAt,
    userId: req.user.id,
  });
  await logActivity(req.user.id, 'post.created', `post ${post.id} (${postingMode || 'publish'})`, clientIp(req));
  res.status(201).json({ post });
}));

/**
 * Publish now. Requires `confirm: true` from an explicit user action.
 * The brief: "Never publish anything without my explicit confirmation."
 */
router.post('/posts/:id/publish', requireEditor, publishLimiter, asyncHandler(async (req, res) => {
  const confirm = req.body?.confirm === true;
  const platforms = Array.isArray(req.body?.platforms) ? req.body.platforms : null;
  const result = await publishPost(Number(req.params.id), { confirm, userId: req.user.id, platformOverride: platforms });
  await logActivity(req.user.id, 'post.published', `post ${req.params.id} → ${result.status}`, clientIp(req), result.status === 'failed' ? 'error' : 'info');
  res.json(result);
}));

router.post('/posts/:id/cancel', requireEditor, asyncHandler(async (req, res) => {
  const post = await cancelPost(Number(req.params.id));
  await logActivity(req.user.id, 'post.cancelled', `post ${req.params.id}`, clientIp(req));
  res.json({ post });
}));

router.post('/posts/:id/reschedule', requireEditor, asyncHandler(async (req, res) => {
  const post = await reschedulePost(Number(req.params.id), req.body?.scheduledAt);
  res.json({ post });
}));

router.delete('/posts/:id', requireEditor, asyncHandler(async (req, res) => {
  await deletePost(Number(req.params.id));
  res.json({ ok: true });
}));

/** Publish a whole campaign: creates one post per campaign item, then publishes each. */
router.post('/campaigns/:id/publish', requireAdmin, publishLimiter, asyncHandler(async (req, res) => {
  if (req.body?.confirm !== true) {
    throw badRequest('Campaign publishing requires explicit confirmation (confirm: true).', 'publish_not_confirmed');
  }
  const campaignId = Number(req.params.id);
  const campaign = await get('SELECT * FROM campaigns WHERE id = ?', [campaignId]);
  if (!campaign) throw notFound('Campaign not found');
  const items = await all('SELECT * FROM campaign_items WHERE campaign_id = ?', [campaignId]);
  if (!items.length) throw badRequest('This campaign has no posters yet');

  const results = [];
  for (const item of items) {
    const poster = item.poster_id ? await get('SELECT * FROM poster_assets WHERE id = ?', [item.poster_id]) : null;
    if (!poster?.export_path) {
      results.push({ itemId: item.id, status: 'skipped', reason: 'poster has no exported image' });
      continue;
    }
    try {
      const existing = await get('SELECT id, status FROM social_posts WHERE campaign_id = ? AND poster_id = ?', [campaignId, item.poster_id]);
      let postId = existing?.id;
      if (!postId) {
        const post = await createPost({
          posterId: poster.id,
          campaignId,
          title: poster.title,
          captionFacebook: item.caption || '',
          captionInstagram: item.caption || '',
          hashtags: JSON.parse(item.hashtags || '[]'),
          link: null,
          platforms: ['facebook', 'instagram'],
          postingMode: 'publish',
          userId: req.user.id,
          status: 'draft',
        });
        postId = post.id;
      }
      const published = await publishPost(postId, { confirm: true, userId: req.user.id });
      results.push({ itemId: item.id, postId, ...published });
    } catch (err) {
      results.push({ itemId: item.id, status: 'failed', error: err.message });
    }
  }
  const anyPublished = results.some((r) => r.status === 'published' || r.status === 'partial');
  await update('campaigns', {
    status: anyPublished ? 'published' : 'draft',
    updated_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  }, 'id = ?', [campaignId]);
  await logActivity(req.user.id, 'campaign.published', `campaign ${campaignId}: ${results.filter((r) => r.status === 'published').length} published`, clientIp(req));
  res.json({ campaignId, results });
}));

/** Manually trigger the scheduler (useful for cron-free hosting + testing). */
router.post('/scheduler/run', requireAdmin, asyncHandler(async (req, res) => {
  const result = await processDuePosts();
  res.json(result);
}));

// ── Analytics ───────────────────────────────────────────────────────────────
router.get('/analytics', requireAuth, asyncHandler(async (_req, res) => {
  res.json(await overview());
}));

router.post('/analytics/refresh', requireAdmin, asyncHandler(async (req, res) => {
  const result = await refreshInsights(Number(req.body?.limit || 25));
  res.json(result);
}));

export default router;
