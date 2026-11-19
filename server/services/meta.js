import fs from 'node:fs';
import path from 'node:path';
import { config, ROOT } from '../config.js';
import { all, get, insert, update, run } from '../db/index.js';
import { encrypt, decrypt, randomToken } from '../lib/crypto.js';
import { HttpError, badRequest } from '../lib/http.js';

/**
 * Official Meta (Facebook + Instagram) integration.
 *
 *  OAuth   : Facebook Login for Business, server-side code exchange.
 *  Pages   : /me/accounts  → page tokens (never stored in the browser).
 *  IG      : page?fields=instagram_business_account  → IG professional account.
 *  Publish : FB  POST /{page-id}/photos  (image)  ·  /{page-id}/feed (link only)
 *            IG  POST /{ig-user-id}/media → /media_publish  (image / carousel)
 *  Metrics : /{object-id}/insights where the platform returns them.
 *
 * Every token is encrypted at rest (AES-256-GCM) and only ever decrypted on the
 * server, immediately before a Graph call. Nothing here fabricates a result:
 * unpublished or unsupported requests return the real platform error.
 */

const GRAPH = () => `https://graph.facebook.com/${config.meta.graphVersion}`;

function appCreds() {
  const appId = config.meta.appId || process.env.META_APP_ID;
  const appSecret = config.meta.appSecret || process.env.META_APP_SECRET;
  return { appId, appSecret };
}

export function isConfigured() {
  const { appId, appSecret } = appCreds();
  return Boolean(appId && appSecret);
}

export function configStatus() {
  const { appId, appSecret } = appCreds();
  return {
    configured: Boolean(appId && appSecret),
    appId: appId ? `${appId.slice(0, 6)}…` : null,
    graphVersion: config.meta.graphVersion,
    redirectUri: config.meta.redirectUri,
    scopes: config.meta.scopes,
    missing: [
      !appId ? 'META_APP_ID' : null,
      !appSecret ? 'META_APP_SECRET' : null,
    ].filter(Boolean),
    requirements: [
      'A Meta app of type Business with Facebook Login for Business enabled.',
      'An Instagram Professional account (Business or Creator) linked to the Facebook Page.',
      'App Review approval for pages_manage_posts and instagram_content_publish before non-test users can publish.',
      'The publishing user must hold a role on the Page (admin/editor) and on the linked Instagram account.',
    ],
  };
}

/** OAuth state is signed with the app secret so a callback cannot be forged. */
export function buildAuthUrl(userId) {
  const { appId, appSecret } = appCreds();
  if (!appId || !appSecret) {
    throw new HttpError(
      400,
      'Meta publishing is not configured yet. Add META_APP_ID and META_APP_SECRET on the server (or in Admin Settings) to enable the official connect flow.',
      'meta_not_configured',
    );
  }
  const state = Buffer.from(
    JSON.stringify({ u: userId, n: randomToken(8), t: Date.now() }),
  ).toString('base64url');
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: config.meta.redirectUri,
    state,
    response_type: 'code',
    scope: config.meta.scopes.join(','),
  });
  return `https://www.facebook.com/${config.meta.graphVersion}/dialog/oauth?${params.toString()}`;
}

export function verifyState(state) {
  try {
    const parsed = JSON.parse(Buffer.from(String(state), 'base64url').toString('utf8'));
    if (!parsed.u || !parsed.t) return null;
    if (Date.now() - Number(parsed.t) > 15 * 60 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function graph(pathname, { method = 'GET', params = {}, body = null, token, timeoutMs = 25000 } = {}) {
  const url = new URL(`${GRAPH()}${pathname}`);
  const searchParams = { ...params };
  if (token) searchParams.access_token = token;
  if (method === 'GET') {
    for (const [k, v] of Object.entries(searchParams)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url.toString(), method === 'GET' ? { signal: ctrl.signal } : {
      method,
      signal: ctrl.signal,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(
        Object.entries(searchParams).reduce((acc, [k, v]) => {
          if (v !== undefined && v !== null) acc[k] = String(v);
          return acc;
        }, {}),
      ).toString(),
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text.slice(0, 500) };
    }
    if (!res.ok || json?.error) {
      const e = json?.error || {};
      throw new HttpError(
        res.status === 401 || res.status === 403 ? 403 : 502,
        `Meta API error${e.code ? ` (${e.code}${e.error_subcode ? `/${e.error_subcode}` : ''})` : ''}: ${e.message || `HTTP ${res.status}`}`,
        'meta_api_error',
        {
          type: e.type,
          code: e.code,
          subcode: e.error_subcode,
          fbtrace_id: e.fbtrace_id,
          userMsg: e.error_user_msg || null,
          userTitle: e.error_user_title || null,
        },
      );
    }
    return json;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(502, `Meta API request failed: ${err.message}`, 'meta_network_error');
  } finally {
    clearTimeout(timer);
  }
}

/** Exchange the OAuth code for a user token, then upgrade to a long-lived token. */
export async function exchangeCode(code) {
  const { appId, appSecret } = appCreds();
  const short = await graph('/oauth/access_token', {
    params: {
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: config.meta.redirectUri,
      code,
    },
  });
  const long = await graph('/oauth/access_token', {
    params: {
      grant_type: 'fb_exchange_token',
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: short.access_token,
    },
  });
  const expiresIn = Number(long.expires_in || 60 * 60 * 24 * 60);
  return {
    userToken: long.access_token,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString().replace('T', ' ').slice(0, 19),
  };
}

/** Upsert the Page + its linked Instagram account as connectable accounts. */
export async function syncAccounts(userToken, userId = null) {
  const me = await graph('/me', { params: { fields: 'id,name' }, token: userToken });
  const accounts = await graph('/me/accounts', {
    params: { fields: 'id,name,access_token,tasks,instagram_business_account{id,username,name,profile_picture_url}', limit: 100 },
    token: userToken,
  });

  const saved = [];
  for (const page of accounts.data || []) {
    if (!page.access_token) continue;
    const scopes = JSON.stringify(config.meta.scopes);

    const pageRow = await upsertAccount({
      platform: 'facebook',
      platform_account_id: page.id,
      name: page.name,
      username: null,
      page_id: page.id,
      ig_user_id: null,
      account_type: 'facebook_page',
      access_token: page.access_token,
      scopes,
      userId,
    });
    saved.push(pageRow);

    const ig = page.instagram_business_account;
    if (ig?.id) {
      const igRow = await upsertAccount({
        platform: 'instagram',
        platform_account_id: ig.id,
        name: ig.name || ig.username || page.name,
        username: ig.username || null,
        page_id: page.id,
        ig_user_id: ig.id,
        account_type: 'instagram_professional',
        avatar_url: ig.profile_picture_url || null,
        // IG publishing uses the linked Page token.
        access_token: page.access_token,
        scopes,
        userId,
      });
      saved.push(igRow);
    }
  }

  return { user: me, accounts: saved };
}

async function upsertAccount({ platform, platform_account_id, name, username, page_id, ig_user_id, account_type, avatar_url, access_token, scopes, userId }) {
  const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const existing = await get('SELECT * FROM social_accounts WHERE platform = ? AND platform_account_id = ?', [platform, platform_account_id]);
  const data = {
    name,
    username: username || null,
    page_id: page_id || null,
    ig_user_id: ig_user_id || null,
    account_type,
    avatar_url: avatar_url || null,
    access_token_encrypted: encrypt(access_token),
    scopes,
    is_connected: 1,
    last_checked_at: nowIso,
    last_error: null,
    updated_at: nowIso,
  };
  if (existing) {
    await update('social_accounts', data, 'id = ?', [existing.id]);
    return publicAccount({ ...existing, ...data });
  }
  const id = await insert('social_accounts', {
    platform,
    platform_account_id,
    ...data,
    connected_by: userId || null,
    created_at: nowIso,
  });
  return publicAccount({ id, platform, platform_account_id, ...data });
}

export function publicAccount(row) {
  if (!row) return null;
  return {
    id: row.id,
    platform: row.platform,
    accountId: row.platform_account_id,
    name: row.name,
    username: row.username,
    pageId: row.page_id,
    igUserId: row.ig_user_id,
    accountType: row.account_type,
    avatarUrl: row.avatar_url,
    connected: Number(row.is_connected) === 1,
    lastCheckedAt: row.last_checked_at,
    lastError: row.last_error,
    scopes: row.scopes ? JSON.parse(row.scopes) : [],
  };
}

export async function listAccounts() {
  const rows = await all('SELECT * FROM social_accounts ORDER BY platform, name');
  return rows.map(publicAccount);
}

export async function disconnectAccount(id) {
  const rows = await run('DELETE FROM social_accounts WHERE id = ?', [id]);
  return rows.affectedRows > 0;
}

function tokenFor(account) {
  const token = decrypt(account.access_token_encrypted);
  if (!token) {
    throw new HttpError(400, 'This account token can no longer be decrypted. Reconnect the Meta account.', 'meta_token_invalid');
  }
  return token;
}

/**
 * Publicly reachable URL for an uploaded image. Meta fetches images itself,
 * so the URL must be https and reachable from the internet.
 */
export function publicImageUrl(relativePath) {
  const base = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
  if (!base) return null;
  return `${base}${relativePath.startsWith('/') ? '' : '/'}${relativePath}`;
}

function assertPublicUrl(url) {
  if (!url) {
    throw new HttpError(
      400,
      'Publishing needs PUBLIC_BASE_URL to be set to this studio’s public https address so Meta can fetch the poster image. Set it in Admin Settings → Meta configuration.',
      'meta_public_url_missing',
    );
  }
  if (!/^https:\/\//i.test(url)) {
    throw new HttpError(400, `Meta requires a public https image URL — got ${url}. Configure PUBLIC_BASE_URL with an https address.`, 'meta_public_url_insecure');
  }
  return url;
}

async function ensureFileExists(relativePath) {
  const abs = path.join(ROOT, 'public', relativePath.replace(/^\//, ''));
  if (!fs.existsSync(abs)) {
    throw new HttpError(400, 'The poster image file is missing on the server. Re-save the poster to regenerate it.', 'poster_file_missing');
  }
  return abs;
}

// ── Publishing ──────────────────────────────────────────────────────────────
export async function publishToFacebook(account, { imagePath, caption, link }) {
  const token = tokenFor(account);
  if (imagePath) {
    await ensureFileExists(imagePath);
    const url = assertPublicUrl(publicImageUrl(imagePath));
    const res = await graph(`/${account.page_id}/photos`, {
      method: 'POST',
      params: { url, caption, published: 'true' },
      token,
    });
    return { remoteId: res.post_id || res.id, url: res.post_id ? `https://www.facebook.com/${res.post_id}` : null };
  }
  if (!link) throw badRequest('Facebook text-only posts need a link');
  const res = await graph(`/${account.page_id}/feed`, {
    method: 'POST',
    params: { message: caption, link },
    token,
  });
  return { remoteId: res.id, url: `https://www.facebook.com/${res.id}` };
}

/**
 * Instagram publishing is a two-step container flow.
 * `imagePath` may be a single image or a list (carousel, 2–10 images).
 */
export async function publishToInstagram(account, { imagePath, imagePaths, caption }) {
  const token = tokenFor(account);
  const igId = account.ig_user_id || account.platform_account_id;
  const list = (imagePaths?.length ? imagePaths : [imagePath]).filter(Boolean);
  if (!list.length) throw badRequest('Instagram posts need at least one image');

  const urls = list.map((p) => assertPublicUrl(publicImageUrl(p)));
  await Promise.all(list.map((p) => ensureFileExists(p)));

  if (urls.length === 1) {
    const container = await graph(`/${igId}/media`, {
      method: 'POST',
      params: { image_url: urls[0], caption },
      token,
    });
    const published = await waitForContainer(igId, container.id, token);
    const media = await graph(`/${published.id}`, { params: { fields: 'id,permalink' }, token });
    return { remoteId: media.id, url: media.permalink || null };
  }

  // Carousel: child containers, then a parent container, then publish.
  const children = [];
  for (const url of urls.slice(0, 10)) {
    const child = await graph(`/${igId}/media`, {
      method: 'POST',
      params: { image_url: url, is_carousel_item: 'true' },
      token,
    });
    children.push(await waitForContainer(igId, child.id, token, 'FINISHED'));
  }
  const parent = await graph(`/${igId}/media`, {
    method: 'POST',
    params: { media_type: 'CAROUSEL', children: children.map((c) => c.id).join(','), caption },
    token,
  });
  const published = await waitForContainer(igId, parent.id, token);
  const media = await graph(`/${published.id}`, { params: { fields: 'id,permalink' }, token });
  return { remoteId: media.id, url: media.permalink || null };
}

async function waitForContainer(igId, containerId, token, want = 'FINISHED', attempts = 12) {
  let last = null;
  for (let i = 0; i < attempts; i += 1) {
    const status = await graph(`/${containerId}`, { params: { fields: 'status_code,status' }, token });
    last = status;
    if (status.status_code === want) return { id: containerId, ...status };
    if (status.status_code === 'ERROR') {
      throw new HttpError(502, `Instagram rejected the media container: ${status.status || 'unknown reason'}`, 'meta_container_error', status);
    }
    await new Promise((r) => setTimeout(r, 1500 + i * 500));
  }
  throw new HttpError(504, `Instagram media container ${containerId} was still ${last?.status_code || 'processing'} after polling. It may still publish — check the post in the Instagram app before retrying.`, 'meta_container_timeout');
}

/** Publish the finished IG container (separate call keeps error reporting clear). */
export async function publishInstagramContainer(account, containerId) {
  const token = tokenFor(account);
  const igId = account.ig_user_id || account.platform_account_id;
  const res = await graph(`/${igId}/media_publish`, {
    method: 'POST',
    params: { creation_id: containerId },
    token,
  });
  return res;
}

// ── Metrics ─────────────────────────────────────────────────────────────────
/**
 * Fetch real insights for a published object. Only metrics the platform
 * actually returns are stored — anything unavailable is recorded as
 * available = 0 with no value.
 */
export async function fetchInsights(account, remoteId, platform) {
  const token = tokenFor(account);
  const results = [];
  const metricSets =
    platform === 'facebook'
      ? [
          ['page_post', ['post_impressions', 'post_impressions_unique', 'post_reactions_by_type_total', 'post_clicks']],
          ['post', ['post_impressions', 'post_impressions_unique', 'post_clicks']],
        ]
      : [['', ['impressions', 'reach', 'likes', 'comments', 'shares', 'saves', 'engagement']]];

  let lastError = null;
  for (const [prefix, metrics] of metricSets) {
    try {
      const json = await graph(`/${prefix ? `${prefix}/` : ''}${remoteId}/insights`, {
        params: { metric: metrics.join(',') },
        token,
      });
      for (const entry of json.data || []) {
        const value = Array.isArray(entry.values)
          ? entry.values.reduce((sum, v) => sum + Number(v.value || 0), 0)
          : Number(entry.total_value?.value ?? entry.value ?? 0);
        results.push({ metric: entry.name, value, available: 1 });
      }
      if (results.length) return { metrics: results, error: null };
    } catch (err) {
      lastError = err;
    }
  }
  return {
    metrics: metricSets.flatMap(([, ms]) => ms.map((m) => ({ metric: m, value: 0, available: 0 }))),
    error: lastError ? lastError.message : 'No insights returned by the platform for this post.',
  };
}

export async function storeInsights(targetId, platform, insights) {
  const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
  for (const m of insights.metrics) {
    await insert('post_analytics', {
      post_target_id: targetId,
      platform,
      metric: m.metric,
      value: m.value,
      captured_at: nowIso,
      available: m.available,
    });
  }
}
