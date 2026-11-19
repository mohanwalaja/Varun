import express from 'express';
import { config } from '../config.js';
import { all, get, insert, update } from '../db/index.js';
import { asyncHandler, badRequest } from '../lib/http.js';
import { requireAdmin, logActivity, clientIp } from '../lib/auth.js';
import { encrypt, decrypt, maskSecret } from '../lib/crypto.js';

const router = express.Router();
const nowIso = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** Settings the admin UI may read. Secrets are returned masked, never raw. */
const EDITABLE = [
  { key: 'ai.textProvider', label: 'Text provider', group: 'AI', type: 'select', options: ['local', 'openai', 'openai-compatible', 'anthropic', 'gemini'], secret: false },
  { key: 'ai.openai.apiKey', label: 'OpenAI API key', group: 'AI', type: 'password', secret: true },
  { key: 'ai.openai.baseUrl', label: 'OpenAI-compatible base URL', group: 'AI', type: 'text', secret: false },
  { key: 'ai.openai.textModel', label: 'Text model', group: 'AI', type: 'text', secret: false },
  { key: 'ai.anthropic.apiKey', label: 'Anthropic API key', group: 'AI', type: 'password', secret: true },
  { key: 'ai.gemini.apiKey', label: 'Google Gemini API key', group: 'AI', type: 'password', secret: true },
  { key: 'ai.imageProvider', label: 'Image provider', group: 'AI', type: 'select', options: ['none', 'openai', 'stability'], secret: false },
  { key: 'ai.openai.imageModel', label: 'Image model', group: 'AI', type: 'text', secret: false },
  { key: 'ai.stability.apiKey', label: 'Stability API key', group: 'AI', type: 'password', secret: true },
  { key: 'ai.tone', label: 'Copy tone', group: 'AI', type: 'text', secret: false },
  { key: 'meta.appId', label: 'Meta App ID', group: 'Meta', type: 'text', secret: false },
  { key: 'meta.appSecret', label: 'Meta App Secret', group: 'Meta', type: 'password', secret: true },
  { key: 'meta.redirectUri', label: 'OAuth redirect URI', group: 'Meta', type: 'text', secret: false },
  { key: 'public.baseUrl', label: 'Public base URL (https, for Meta image fetch)', group: 'Meta', type: 'text', secret: false },
  { key: 'brand.defaultLink', label: 'Default link for captions', group: 'Brand', type: 'text', secret: false },
  { key: 'publish.requireConfirm', label: 'Always require publish confirmation', group: 'Safety', type: 'boolean', secret: false },
];

router.get('/', requireAdmin, asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM settings');
  const map = new Map(rows.map((r) => [r.key, r]));
  const settings = EDITABLE.map((def) => {
    const row = map.get(def.key);
    let value = row?.value ?? '';
    if (def.secret && value) value = maskSecret(decrypt(value), 4);
    return { ...def, value, isSet: Boolean(row?.value), updatedAt: row?.updated_at || null };
  });
  res.json({
    settings,
    environment: {
      dbClient: config.database.client,
      nodeEnv: config.env,
      metaConfigured: Boolean((config.meta.appId || process.env.META_APP_ID) && (config.meta.appSecret || process.env.META_APP_SECRET)),
      publicBaseUrl: process.env.PUBLIC_BASE_URL || null,
      graphVersion: config.meta.graphVersion,
    },
    advisory: [
      'Secrets are encrypted with AES-256-GCM using APP_SECRET. Set APP_SECRET in the environment so keys survive redeploys.',
      'Meta requires PUBLIC_BASE_URL to be a public https address: Meta fetches the poster image from that URL when publishing.',
      'Publishing only works after Meta app review approves pages_manage_posts and instagram_content_publish for your app.',
    ],
  });
}));

router.put('/', requireAdmin, asyncHandler(async (req, res) => {
  const updates = req.body?.settings || {};
  const saved = [];
  for (const [key, raw] of Object.entries(updates)) {
    const def = EDITABLE.find((d) => d.key === key);
    if (!def) continue;
    // A masked value means "unchanged" — never overwrite a secret with bullets.
    if (def.secret && typeof raw === 'string' && raw.includes('•')) continue;
    const value = def.secret ? encrypt(String(raw)) : String(raw);
    const existing = await get('SELECT key FROM settings WHERE key = ?', [key]);
    if (existing) {
      await update('settings', { value, is_secret: def.secret ? 1 : 0, updated_at: nowIso() }, 'key = ?', [key]);
    } else {
      await insert('settings', { key, value, is_secret: def.secret ? 1 : 0, updated_at: nowIso() });
    }
    saved.push(key);

    // Mirror the values the runtime reads from process.env so a save takes
    // effect immediately without a restart.
    if (key === 'public.baseUrl' && raw) process.env.PUBLIC_BASE_URL = String(raw);
    if (key === 'meta.appId' && raw) config.meta.appId = String(raw);
    if (key === 'meta.appSecret' && raw) config.meta.appSecret = String(raw);
    if (key === 'meta.redirectUri' && raw) config.meta.redirectUri = String(raw);
  }
  await logActivity(req.user.id, 'settings.updated', saved.join(', '), clientIp(req));
  res.json({ saved });
}));

/** Runtime overrides pulled from the DB at boot. */
export async function loadRuntimeOverrides() {
  const rows = await all("SELECT key, value, is_secret FROM settings WHERE key LIKE 'meta.%' OR key = 'public.baseUrl'");
  for (const r of rows) {
    const value = Number(r.is_secret) === 1 ? decrypt(r.value) : r.value;
    if (r.key === 'meta.appId') config.meta.appId = value;
    if (r.key === 'meta.appSecret') config.meta.appSecret = value;
    if (r.key === 'meta.redirectUri') config.meta.redirectUri = value;
    if (r.key === 'public.baseUrl') process.env.PUBLIC_BASE_URL = value;
  }
}

export default router;
