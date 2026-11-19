import express from 'express';
import { config } from '../config.js';
import { get, update } from '../db/index.js';
import { asyncHandler, badRequest, notFound } from '../lib/http.js';
import { requireAdmin, requireEditor, logActivity, clientIp } from '../lib/auth.js';
import {
  buildAuthUrl, verifyState, exchangeCode, syncAccounts, listAccounts, disconnectAccount, configStatus,
} from '../services/meta.js';
import { rateLimit } from '../lib/rateLimit.js';

const router = express.Router();

router.get('/status', asyncHandler(async (_req, res) => {
  const accounts = await listAccounts();
  res.json({
    config: configStatus(),
    accounts,
    pending: await countPending(),
  });
}));

async function countPending() {
  const { all } = await import('../db/index.js');
  const rows = await all("SELECT COUNT(*) AS n FROM social_posts WHERE status = 'scheduled'");
  return { scheduled: Number(rows[0]?.n || 0) };
}

/** Start official Meta OAuth. Admin only — the flow grants publishing rights. */
router.get('/connect', requireAdmin, asyncHandler(async (req, res) => {
  const url = buildAuthUrl(req.user.id);
  res.json({ authUrl: url, redirectUri: config.meta.redirectUri });
}));

/** OAuth callback (opened in the browser after Facebook consent). */
router.get('/callback', asyncHandler(async (req, res) => {
  const { code, state, error, error_description: errorDescription } = req.query;
  const page = (title, body) => res.status(error ? 400 : 200).send(renderCallbackPage(title, body));
  if (error) {
    await logActivity(null, 'meta.connect_failed', `${error}: ${errorDescription || ''}`, clientIp(req), 'warn');
    return page('Connection cancelled', `${error}${errorDescription ? ` — ${errorDescription}` : ''}`);
  }
  if (!code || !state) return page('Connection failed', 'Missing OAuth code or state.');
  const parsed = verifyState(state);
  if (!parsed) return page('Connection failed', 'This connection link expired or was tampered with. Start again from Meta Accounts.');

  try {
    const { userToken } = await exchangeCode(String(code));
    const result = await syncAccounts(userToken, parsed.u);
    await logActivity(parsed.u, 'meta.connected', result.accounts.map((a) => `${a.platform}:${a.name}`).join(', '), clientIp(req));
    const list = result.accounts
      .map((a) => `<li><strong>${escapeHtml(a.name)}</strong> — ${a.platform === 'instagram' ? `Instagram @${escapeHtml(a.username || a.accountId)}` : 'Facebook Page'}</li>`)
      .join('');
    return page(
      'Meta account connected',
      `<p>Signed in as ${escapeHtml(result.user?.name || 'your Meta user')}.</p>
       <ul>${list || '<li>No publishable Pages were found on this account.</li>'}</ul>
       <p>You can close this window and return to ASTRO SIVAM Marketing Studio.</p>`,
    );
  } catch (err) {
    await logActivity(parsed.u, 'meta.connect_failed', err.message, clientIp(req), 'error');
    return page('Connection failed', escapeHtml(err.message));
  }
}));

router.post('/sync', requireAdmin, asyncHandler(async (req, res) => {
  res.json({ accounts: await listAccounts() });
}));

router.delete('/accounts/:id', requireAdmin, asyncHandler(async (req, res) => {
  const ok = await disconnectAccount(Number(req.params.id));
  if (!ok) throw notFound('Account not found');
  await logActivity(req.user.id, 'meta.disconnected', `account ${req.params.id}`, clientIp(req));
  res.json({ ok: true });
}));

/** Manual account entry is allowed only for READ-ONLY connection testing — no tokens are stored. */
router.post('/accounts/:id/check', requireAdmin, asyncHandler(async (req, res) => {
  const account = await get('SELECT * FROM social_accounts WHERE id = ?', [Number(req.params.id)]);
  if (!account) throw notFound('Account not found');
  await update('social_accounts', {
    last_checked_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
    last_error: null,
  }, 'id = ?', [account.id]);
  res.json({ ok: true });
}));

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderCallbackPage(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — ASTRO SIVAM Marketing Studio</title>
  <style>
    :root{color-scheme:light}
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d0a14;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#f7f2e8}
    .card{max-width:440px;padding:32px;border-radius:20px;background:linear-gradient(160deg,#1b1526,#120e1a);border:1px solid #3a2f4d;box-shadow:0 30px 80px rgba(0,0,0,.55)}
    h1{font-size:22px;margin:0 0 12px;font-weight:600}
    p,li{line-height:1.55;color:#cbbfdd;font-size:15px}
    ul{padding-left:18px}
    a.btn{display:inline-block;margin-top:20px;padding:12px 18px;border-radius:12px;background:#e8c170;color:#1a1410;text-decoration:none;font-weight:600}
  </style></head>
  <body><div class="card"><h1>${escapeHtml(title)}</h1>${body}
  <a class="btn" href="/">Return to the studio</a></div></body></html>`;
}

export default router;
