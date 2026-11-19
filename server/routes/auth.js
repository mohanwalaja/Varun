import express from 'express';
import { config } from '../config.js';
import { all, get, update, insert } from '../db/index.js';
import { verifyPassword, hashPassword, passwordProblems, generatePassword } from '../lib/passwords.js';
import {
  attachUser, createSession, destroySession, requireAuth, requireAdmin, logActivity, clientIp,
} from '../lib/auth.js';
import { asyncHandler, badRequest, unauthorized, forbidden } from '../lib/http.js';
import { rateLimit } from '../lib/rateLimit.js';

const router = express.Router();

const loginLimiter = rateLimit({
  limit: config.rateLimit.authPerMin,
  windowMs: 60_000,
  message: `Too many sign-in attempts. Wait a minute and try again.`,
});

router.use(attachUser);

router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw badRequest('Email and password are required');
  const user = await get('SELECT * FROM users WHERE email = ?', [String(email).toLowerCase().trim()]);
  const ok = user && Number(user.is_active) === 1 && (await verifyPassword(password, user.password_hash));
  if (!ok) {
    await logActivity(user?.id || null, 'auth.login_failed', `Failed sign-in for ${String(email).slice(0, 80)}`, clientIp(req), 'warn');
    throw unauthorized('Email or password is incorrect');
  }
  await createSession(req, res, user);
  await logActivity(user.id, 'auth.login', 'Signed in', clientIp(req));
  res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role, mustChangePassword: Number(user.must_change_password) === 1 },
  });
}));

router.post('/logout', asyncHandler(async (req, res) => {
  if (req.user) await logActivity(req.user.id, 'auth.logout', 'Signed out', clientIp(req));
  await destroySession(req, res);
  res.json({ ok: true });
}));

router.get('/me', asyncHandler(async (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: req.user });
}));

router.post('/change-password', requireAuth, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const user = await get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!(await verifyPassword(currentPassword, user.password_hash))) {
    throw unauthorized('Your current password is not correct');
  }
  const problems = passwordProblems(newPassword);
  if (problems.length) throw badRequest(`New password needs ${problems.join(', ')}`);
  await update('users', {
    password_hash: await hashPassword(newPassword),
    must_change_password: 0,
    updated_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  }, 'id = ?', [user.id]);
  await logActivity(user.id, 'auth.password_changed', 'Password changed', clientIp(req));
  res.json({ ok: true });
}));

// ── User administration (admin only) ────────────────────────────────────────
router.get('/users', requireAdmin, asyncHandler(async (_req, res) => {
  const rows = await all('SELECT id, email, name, role, is_active, last_login_at, created_at FROM users ORDER BY id');
  res.json({ users: rows });
}));

router.post('/users', requireAdmin, asyncHandler(async (req, res) => {
  const { email, name, role = 'editor', password } = req.body || {};
  if (!email || !name) throw badRequest('Name and email are required');
  if (!['admin', 'editor', 'viewer'].includes(role)) throw badRequest('Role must be admin, editor or viewer');
  const temp = password || generatePassword(14);
  const problems = passwordProblems(temp);
  if (problems.length) throw badRequest(`Password needs ${problems.join(', ')}`);
  try {
    const id = await insert('users', {
      email: String(email).toLowerCase().trim(),
      name,
      password_hash: await hashPassword(temp),
      role,
      is_active: 1,
      must_change_password: 1,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
    await logActivity(req.user.id, 'users.created', `${email} (${role})`, clientIp(req));
    res.status(201).json({ id, temporaryPassword: password ? undefined : temp });
  } catch (err) {
    if (err.isDuplicate) throw badRequest('A user with that email already exists');
    throw err;
  }
}));

router.patch('/users/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { role, isActive, name } = req.body || {};
  if (id === req.user.id && role && role !== 'admin') throw forbidden('You cannot remove your own administrator role');
  const data = {};
  if (role) {
    if (!['admin', 'editor', 'viewer'].includes(role)) throw badRequest('Invalid role');
    data.role = role;
  }
  if (isActive !== undefined) data.is_active = isActive ? 1 : 0;
  if (name) data.name = name;
  data.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
  await update('users', data, 'id = ?', [id]);
  await logActivity(req.user.id, 'users.updated', `user ${id}`, clientIp(req));
  res.json({ ok: true });
}));

router.post('/users/:id/reset-password', requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const target = await get('SELECT id, email FROM users WHERE id = ?', [id]);
  if (!target) throw badRequest('User not found');
  const temp = generatePassword(14);
  await update('users', {
    password_hash: await hashPassword(temp),
    must_change_password: 1,
    updated_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
  }, 'id = ?', [id]);
  await logActivity(req.user.id, 'users.password_reset', target.email, clientIp(req));
  res.json({ temporaryPassword: temp });
}));

export default router;
