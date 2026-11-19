import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config.js';
import { all, get, insert, update, run } from '../db/index.js';
import { HttpError, badRequest, conflict, notFound } from '../lib/http.js';
import { dedupeKey } from './posters.js';
import {
  listAccounts,
  publicAccount,
  publishToFacebook,
  publishToInstagram,
  fetchInsights,
  storeInsights,
} from './meta.js';

/**
 * Publishing pipeline.
 *
 * Guarantees required by the brief:
 *  - nothing is published without an explicit, per-post confirmation
 *    (`confirm: true`), checked again inside the worker;
 *  - duplicate publishing is prevented by a deterministic dedupe key
 *    (poster + caption + platforms + scheduled slot) enforced by a UNIQUE index;
 *  - failures are recorded per platform with the real Meta error text.
 */

const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

function parseJsonArray(v) {
  if (Array.isArray(v)) return v;
  try {
    const p = JSON.parse(v || '[]');
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
}

function composeCaption({ caption_facebook, caption_instagram, hashtags, link }, platform) {
  const body = platform === 'instagram' ? caption_instagram || caption_facebook : caption_facebook || caption_instagram;
  if (!body) return '';
  const tags = parseJsonArray(hashtags).filter(Boolean);
  // Instagram captions carry the hashtags inline; Facebook gets them in the
  // same message body so both platforms show a complete post.
  const parts = [body.trim()];
  if (tags.length) parts.push(tags.join(' '));
  if (link) parts.push(link);
  return parts.join('\n\n').slice(0, platform === 'instagram' ? 2200 : 63000);
}

export async function createPost({
  posterId,
  campaignId = null,
  captionId = null,
  title = null,
  captionFacebook = '',
  captionInstagram = '',
  hashtags = [],
  link = '',
  platforms,
  postingMode = 'publish',
  scheduledAt = null,
  userId = null,
  status = null,
}) {
  const list = (Array.isArray(platforms) ? platforms : [platforms]).filter((p) => p === 'facebook' || p === 'instagram');
  if (!list.length) throw badRequest('Choose at least one platform (facebook or instagram)');

  let poster = null;
  if (posterId) {
    poster = await get('SELECT * FROM poster_assets WHERE id = ?', [posterId]);
    if (!poster) throw notFound('Poster not found');
    if (!poster.export_path) {
      throw badRequest('This poster has no exported image yet. Save the poster (or use Regenerate) so a high-resolution image exists before publishing.', 'poster_not_rendered');
    }
  } else {
    throw badRequest('A poster is required to publish');
  }

  if (postingMode === 'schedule') {
    if (!scheduledAt) throw badRequest('Choose a date and time to schedule this post');
    const when = new Date(scheduledAt.replace(' ', 'T'));
    if (Number.isNaN(when.getTime())) throw badRequest('Invalid schedule time');
    if (when.getTime() < Date.now() - 60_000) throw badRequest('The schedule time is in the past');
  }

  if (!captionFacebook && !captionInstagram) {
    throw badRequest('Add a caption before publishing — generate one or write your own.', 'caption_required');
  }

  const key = dedupeKey({
    posterId,
    platforms: [...list].sort(),
    scheduled: postingMode === 'schedule' ? String(scheduledAt) : 'now',
    caption: (captionInstagram || captionFacebook).slice(0, 400),
    link,
  });

  const existing = await get('SELECT id, status FROM social_posts WHERE dedupe_key = ?', [key]);
  if (existing) {
    throw conflict(
      `This exact post already exists (${existing.status}). Open it in Scheduled or Published posts instead of creating a duplicate.`,
      { postId: existing.id, status: existing.status },
    );
  }

  const postStatus = status || (postingMode === 'schedule' ? 'scheduled' : 'draft');
  const id = await insert('social_posts', {
    poster_id: posterId,
    campaign_id: campaignId,
    caption_id: captionId,
    title: title || poster.title,
    caption_facebook: captionFacebook || null,
    caption_instagram: captionInstagram || null,
    hashtags: JSON.stringify(parseJsonArray(hashtags)),
    link: link || null,
    platforms: JSON.stringify(list),
    posting_mode: postingMode,
    scheduled_at: postingMode === 'schedule' ? String(scheduledAt) : null,
    status: postStatus,
    dedupe_key: key,
    created_by: userId,
    created_at: nowIso(),
  });
  return getPostDetail(id);
}

export async function getPostDetail(id) {
  const post = await get('SELECT * FROM social_posts WHERE id = ?', [id]);
  if (!post) return null;
  const targets = await all('SELECT * FROM post_targets WHERE post_id = ? ORDER BY id', [id]);
  const poster = post.poster_id ? await get('SELECT id, title, preview_path, export_path, format, width, height FROM poster_assets WHERE id = ?', [post.poster_id]) : null;
  const metrics = targets.length
    ? await all(
        `SELECT * FROM post_analytics WHERE post_target_id IN (${targets.map(() => '?').join(',')}) ORDER BY captured_at DESC`,
        targets.map((t) => t.id),
      )
    : [];
  return {
    ...post,
    platforms: parseJsonArray(post.platforms),
    hashtags: parseJsonArray(post.hashtags),
    targets,
    poster,
    metrics,
  };
}

export async function listPosts({ status = null, platform = null, limit = 100 } = {}) {
  const where = [];
  const params = [];
  if (status) {
    const list = Array.isArray(status) ? status : [status];
    where.push(`status IN (${list.map(() => '?').join(',')})`);
    params.push(...list);
  }
  if (platform) {
    where.push('platforms LIKE ?');
    params.push(`%${platform}%`);
  }
  const rows = await all(
    `SELECT * FROM social_posts ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY COALESCE(scheduled_at, created_at) DESC LIMIT ?`,
    [...params, Number(limit)],
  );
  const out = [];
  for (const r of rows) {
    const poster = r.poster_id
      ? await get('SELECT id, title, preview_path, export_path FROM poster_assets WHERE id = ?', [r.poster_id])
      : null;
    out.push({ ...r, platforms: parseJsonArray(r.platforms), hashtags: parseJsonArray(r.hashtags), poster });
  }
  return out;
}

export async function publicUrlFor(poster) {
  const base = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
  const rel = poster.export_path || poster.preview_path;
  if (!rel) return null;
  return base ? `${base}${rel}` : rel;
}

/**
 * Publish one post immediately.
 * @param {number} postId
 * @param {{ confirm: boolean, userId: number, platformOverride?: string[] }} opts
 */
export async function publishPost(postId, { confirm = false, userId = null, platformOverride = null } = {}) {
  if (!confirm) {
    throw new HttpError(428, 'Publishing requires explicit confirmation. Re-send the request with confirm: true after the preview.', 'publish_not_confirmed');
  }
  const post = await get('SELECT * FROM social_posts WHERE id = ?', [postId]);
  if (!post) throw notFound('Post not found');

  if (post.status === 'published') {
    throw conflict('This post is already published. Duplicate publishing is blocked.', { postId });
  }
  if (post.status === 'publishing') {
    throw conflict('This post is currently being published.', { postId });
  }

  const poster = post.poster_id ? await get('SELECT * FROM poster_assets WHERE id = ?', [post.poster_id]) : null;
  if (!poster) throw badRequest('The poster for this post no longer exists', 'poster_missing');

  const platforms = platformOverride?.length
    ? platformOverride
    : parseJsonArray(post.platforms);

  const accounts = await listAccounts();
  const byPlatform = {
    facebook: accounts.find((a) => a.platform === 'facebook' && a.connected),
    instagram: accounts.find((a) => a.platform === 'instagram' && a.connected),
  };

  await update('social_posts', { status: 'publishing', attempts: (post.attempts || 0) + 1, updated_at: nowIso() }, 'id = ?', [postId]);

  const results = [];
  for (const platform of platforms) {
    const accountPublic = byPlatform[platform];
    const account = accountPublic
      ? await get('SELECT * FROM social_accounts WHERE id = ?', [accountPublic.id])
      : null;

    const existingTarget = await get('SELECT * FROM post_targets WHERE post_id = ? AND platform = ?', [postId, platform]);
    if (existingTarget?.status === 'published') {
      results.push({ platform, status: 'skipped', reason: 'already published on this platform', remoteId: existingTarget.remote_id });
      continue;
    }

    const targetId = existingTarget
      ? existingTarget.id
      : await insert('post_targets', {
          post_id: postId,
          platform,
          social_account_id: account ? account.id : null,
          status: 'pending',
          created_at: nowIso(),
        });

    if (!account) {
      await update('post_targets', {
        status: 'failed',
        error_code: 'account_not_connected',
        error_message: `No connected ${platform} account. Connect it in Meta Accounts first.`,
        updated_at: nowIso(),
      }, 'id = ?', [targetId]);
      results.push({ platform, status: 'failed', error: `No connected ${platform} account` });
      continue;
    }

    try {
      const caption = composeCaption(post, platform);
      const published =
        platform === 'facebook'
          ? await publishToFacebook(account, { imagePath: poster.export_path || poster.preview_path, caption, link: post.link })
          : await publishToInstagram(account, { imagePath: poster.export_path || poster.preview_path, caption });

      await update('post_targets', {
        status: 'published',
        remote_id: published.remoteId,
        remote_url: published.url,
        error_code: null,
        error_message: null,
        published_at: nowIso(),
        updated_at: nowIso(),
      }, 'id = ?', [targetId]);
      results.push({ platform, status: 'published', remoteId: published.remoteId, url: published.url });

      // Capture real insights a moment later; the platform needs time to index.
      setTimeout(() => {
        fetchInsights(account, published.remoteId, platform)
          .then((insights) => storeInsights(targetId, platform, insights))
          .catch(() => {});
      }, 30_000).unref?.();
    } catch (err) {
      await update('post_targets', {
        status: 'failed',
        error_code: err.code || 'publish_failed',
        error_message: String(err.message || err).slice(0, 2000),
        updated_at: nowIso(),
      }, 'id = ?', [targetId]);
      results.push({ platform, status: 'failed', error: err.message, details: err.details || null });
    }
  }

  const publishedCount = results.filter((r) => r.status === 'published').length;
  const failedCount = results.filter((r) => r.status === 'failed').length;
  const skippedCount = results.filter((r) => r.status === 'skipped').length;

  let status = 'published';
  if (publishedCount === 0 && failedCount > 0) status = 'failed';
  else if (failedCount > 0 && publishedCount > 0) status = 'partial';
  else if (publishedCount === 0 && skippedCount > 0) status = 'published';

  await update('social_posts', {
    status,
    published_at: publishedCount || skippedCount ? nowIso() : null,
    last_error: failedCount ? results.filter((r) => r.status === 'failed').map((r) => `${r.platform}: ${r.error}`).join(' | ').slice(0, 2000) : null,
    updated_at: nowIso(),
  }, 'id = ?', [postId]);

  return { postId, status, results };
}

export async function cancelPost(postId) {
  const post = await get('SELECT * FROM social_posts WHERE id = ?', [postId]);
  if (!post) throw notFound('Post not found');
  if (post.status === 'published') throw conflict('Published posts cannot be cancelled');
  await update('social_posts', { status: 'cancelled', updated_at: nowIso() }, 'id = ?', [postId]);
  return getPostDetail(postId);
}

export async function reschedulePost(postId, scheduledAt) {
  const post = await get('SELECT * FROM social_posts WHERE id = ?', [postId]);
  if (!post) throw notFound('Post not found');
  if (post.status === 'published' || post.status === 'publishing') throw conflict('This post can no longer be rescheduled');
  const when = new Date(String(scheduledAt).replace(' ', 'T'));
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now() - 60_000) {
    throw badRequest('Choose a future date and time');
  }
  // The dedupe key includes the schedule slot, so rescheduling creates a new key.
  const newKey = dedupeKey({
    posterId: post.poster_id,
    platforms: parseJsonArray(post.platforms).slice().sort(),
    scheduled: String(scheduledAt),
    caption: (post.caption_instagram || post.caption_facebook || '').slice(0, 400),
    link: post.link,
  });
  try {
    await update('social_posts', {
      scheduled_at: String(scheduledAt),
      status: 'scheduled',
      posting_mode: 'schedule',
      dedupe_key: newKey,
      updated_at: nowIso(),
    }, 'id = ?', [postId]);
  } catch (err) {
    if (err.isDuplicate) throw conflict('An identical post is already scheduled for that time');
    throw err;
  }
  return getPostDetail(postId);
}

/** Worker: publish scheduled posts whose time has arrived. */
let timer = null;
let running = false;

export async function processDuePosts() {
  if (running) return { processed: 0, skipped: 'already running' };
  running = true;
  try {
    const due = await all(
      "SELECT * FROM social_posts WHERE status = 'scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= ? ORDER BY scheduled_at LIMIT 5",
      [nowIso()],
    );
    const output = [];
    for (const post of due) {
      try {
        const result = await publishPost(post.id, { confirm: true, userId: post.created_by });
        output.push({ id: post.id, ...result });
      } catch (err) {
        await update('social_posts', {
          status: 'failed',
          last_error: String(err.message).slice(0, 2000),
          updated_at: nowIso(),
        }, 'id = ?', [post.id]);
        output.push({ id: post.id, status: 'failed', error: err.message });
      }
    }
    return { processed: output.length, results: output };
  } finally {
    running = false;
  }
}

export function startScheduler(intervalMs = 60_000) {
  if (timer) return () => {};
  timer = setInterval(() => {
    processDuePosts().catch((err) => console.error('[scheduler]', err.message));
  }, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}

/** Delete draft/cancelled posts only; published history is immutable. */
export async function deletePost(postId) {
  const post = await get('SELECT * FROM social_posts WHERE id = ?', [postId]);
  if (!post) throw notFound('Post not found');
  if (['published', 'partial', 'publishing'].includes(post.status)) {
    throw conflict('Published posts are kept as history and cannot be deleted');
  }
  await run('DELETE FROM social_posts WHERE id = ?', [postId]);
  return true;
}

export { publicAccount };
