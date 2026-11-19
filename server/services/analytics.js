import { all, get } from '../db/index.js';

/**
 * Analytics are assembled ONLY from data the studio actually holds:
 *  - post/target status written by the publishing pipeline,
 *  - metrics returned by the Meta Graph API (post_analytics),
 *  - campaign structure the user created.
 *
 * A metric the platform did not return is reported as `available: false`
 * with a null value — never as a zero that looks like a real measurement.
 */
export async function overview() {
  const counts = await get(
    `SELECT
       SUM(CASE WHEN status IN ('published','partial') THEN 1 ELSE 0 END) AS published,
       SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduled,
       SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
       SUM(CASE WHEN status IN ('draft') THEN 1 ELSE 0 END) AS draft,
       COUNT(*) AS total
     FROM social_posts`,
  );

  const targetCounts = await get(
    `SELECT
       SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
       SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed
     FROM post_targets`,
  );

  const platformRows = await all(
    `SELECT platform,
            SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
            SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed
       FROM post_targets GROUP BY platform`,
  );

  const latestByMetric = await all(
    `SELECT platform, metric, SUM(value) AS value, SUM(available) AS available_rows, COUNT(*) AS rows
       FROM post_analytics
      WHERE captured_at >= ?
      GROUP BY platform, metric`,
    [daysAgo(30)],
  );

  const metrics = {};
  for (const row of latestByMetric) {
    const key = `${row.platform}.${row.metric}`;
    metrics[key] = Number(row.available_rows) > 0 ? Number(row.value) : null;
  }

  const campaigns = await all(
    `SELECT c.id, c.name, c.status,
            (SELECT COUNT(*) FROM campaign_items ci WHERE ci.campaign_id = c.id) AS items,
            (SELECT COUNT(*) FROM social_posts p WHERE p.campaign_id = c.id) AS posts,
            (SELECT COUNT(*) FROM social_posts p WHERE p.campaign_id = c.id AND p.status IN ('published','partial')) AS published
       FROM campaigns c ORDER BY c.created_at DESC LIMIT 20`,
  );

  const timeline = await all(
    `SELECT substr(COALESCE(published_at, created_at), 1, 10) AS day,
            COUNT(*) AS posts
       FROM social_posts
      WHERE status IN ('published','partial')
      GROUP BY day ORDER BY day DESC LIMIT 30`,
  );

  const recentTargets = await all(
    `SELECT t.platform, t.status, t.remote_id, t.remote_url, t.published_at, t.error_message, p.title
       FROM post_targets t JOIN social_posts p ON p.id = t.post_id
      ORDER BY COALESCE(t.published_at, t.updated_at, t.created_at) DESC LIMIT 15`,
  );

  const hasAnyInsights = latestByMetric.some((r) => Number(r.available_rows) > 0);

  return {
    generatedAt: new Date().toISOString(),
    window: { days: 30, from: daysAgo(30) },
    posts: {
      published: Number(counts?.published || 0),
      scheduled: Number(counts?.scheduled || 0),
      failed: Number(counts?.failed || 0),
      draft: Number(counts?.draft || 0),
      total: Number(counts?.total || 0),
    },
    targets: {
      published: Number(targetCounts?.published || 0),
      failed: Number(targetCounts?.failed || 0),
      byPlatform: platformRows.reduce((acc, r) => {
        acc[r.platform] = { published: Number(r.published || 0), failed: Number(r.failed || 0) };
        return acc;
      }, {}),
    },
    platformMetrics: {
      facebook: {
        impressions: metrics['facebook.post_impressions'] ?? null,
        reach: metrics['facebook.post_impressions_unique'] ?? null,
        clicks: metrics['facebook.post_clicks'] ?? null,
        reactions: metrics['facebook.post_reactions_by_type_total'] ?? null,
      },
      instagram: {
        impressions: metrics['instagram.impressions'] ?? null,
        reach: metrics['instagram.reach'] ?? null,
        likes: metrics['instagram.likes'] ?? null,
        comments: metrics['instagram.comments'] ?? null,
        shares: metrics['instagram.shares'] ?? null,
        saves: metrics['instagram.saves'] ?? null,
        engagement: metrics['instagram.engagement'] ?? null,
      },
    },
    insightsAvailable: hasAnyInsights,
    insightsNote: hasAnyInsights
      ? 'Metrics returned by the Meta Graph API for posts published in the last 30 days.'
      : 'No platform insights have been returned yet. Facebook and Instagram insights appear here after posts are published and the platforms start reporting — Instagram requires a Professional account and sufficient followers for some metrics.',
    campaigns: campaigns.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      items: Number(c.items),
      posts: Number(c.posts),
      published: Number(c.published),
    })),
    timeline,
    recentTargets,
  };
}

function daysAgo(n) {
  const d = new Date(Date.now() - n * 24 * 3600 * 1000);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

/** Refresh insights for the most recent published targets. */
export async function refreshInsights(limit = 25) {
  const { fetchInsights, storeInsights, listAccounts } = await import('./meta.js');
  const targets = await all(
    `SELECT t.* FROM post_targets t
      WHERE t.status = 'published' AND t.remote_id IS NOT NULL
      ORDER BY t.published_at DESC LIMIT ?`,
    [limit],
  );
  const accounts = await listAccounts();
  const results = [];
  for (const t of targets) {
    const account = accounts.find((a) => a.platform === t.platform && a.connected);
    if (!account) {
      results.push({ targetId: t.id, platform: t.platform, error: 'No connected account for this platform' });
      continue;
    }
    const { get: dbGet } = await import('../db/index.js');
    const full = await dbGet('SELECT * FROM social_accounts WHERE id = ?', [account.id]);
    try {
      const insights = await fetchInsights(full, t.remote_id, t.platform);
      if (insights.metrics.length) await storeInsights(t.id, t.platform, insights);
      results.push({ targetId: t.id, platform: t.platform, metrics: insights.metrics.length, error: insights.error });
    } catch (err) {
      results.push({ targetId: t.id, platform: t.platform, error: err.message });
    }
  }
  return { refreshed: results.length, results };
}
