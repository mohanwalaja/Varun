import { config } from '../config.js';
import { all, get, insert, run } from '../db/index.js';
import { randomToken, sha256 } from './crypto.js';
import { unauthorized, forbidden } from './http.js';

const ROLE_RANK = { viewer: 1, editor: 2, admin: 3 };

export function cookieOptions(maxAgeSeconds) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
    maxAge: maxAgeSeconds * 1000,
  };
}

export async function createSession(req, res, user) {
  const token = randomToken(32);
  const expires = new Date(Date.now() + config.sessionTtlHours * 3600 * 1000);
  await insert('sessions', {
    user_id: user.id,
    token_hash: sha256(token),
    user_agent: String(req.headers['user-agent'] || '').slice(0, 250),
    ip: clientIp(req),
    expires_at: expires.toISOString().replace('T', ' ').slice(0, 19),
    created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  });
  res.cookie(config.sessionCookie, token, cookieOptions(config.sessionTtlHours * 3600));
  await run('UPDATE users SET last_login_at = ? WHERE id = ?', [
    new Date().toISOString().replace('T', ' ').slice(0, 19),
    user.id,
  ]);
  return token;
}

export async function destroySession(req, res) {
  const token = req.cookies?.[config.sessionCookie];
  if (token) await run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
  res.clearCookie(config.sessionCookie, { path: '/' });
}

export function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length) return fwd.split(',')[0].trim().slice(0, 60);
  return String(req.ip || req.socket?.remoteAddress || '').slice(0, 60);
}

/** Attach req.user when a valid session cookie is present. */
export async function attachUser(req, _res, next) {
  try {
    const token = req.cookies?.[config.sessionCookie];
    req.user = null;
    if (token) {
      const row = await get(
        `SELECT u.id, u.email, u.name, u.role, u.is_active, u.must_change_password, s.expires_at
           FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ?`,
        [sha256(token)],
      );
      if (row && Number(row.is_active) === 1) {
        const expired = new Date(String(row.expires_at).replace(' ', 'T') + 'Z') < new Date();
        if (!expired) {
          req.user = {
            id: row.id,
            email: row.email,
            name: row.name,
            role: row.role,
            mustChangePassword: Number(row.must_change_password) === 1,
          };
        }
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

export function requireRole(minRole) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    const rank = ROLE_RANK[req.user.role] || 0;
    if (rank < (ROLE_RANK[minRole] || 99)) return next(forbidden('Administrator access required'));
    next();
  };
}

export const requireAdmin = requireRole('admin');
export const requireEditor = requireRole('editor');

export async function logActivity(actorId, action, detail, ip = null, level = 'info') {
  try {
    await insert('activity_log', {
      level,
      actor_id: actorId || null,
      action: String(action).slice(0, 120),
      detail: detail ? String(detail).slice(0, 4000) : null,
      ip,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
  } catch {
    /* logging must never break a request */
  }
}

export async function pruneSessions() {
  await run('DELETE FROM sessions WHERE expires_at < ?', [
    new Date().toISOString().replace('T', ' ').slice(0, 19),
  ]);
}

export async function activeSessionCount(userId) {
  const rows = await all('SELECT id FROM sessions WHERE user_id = ?', [userId]);
  return rows.length;
}
