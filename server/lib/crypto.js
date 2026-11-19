import crypto from 'node:crypto';
import { config } from '../config.js';

/**
 * AES-256-GCM encryption for credentials at rest (Meta tokens, API keys).
 * Format: v1.<iv-b64>.<tag-b64>.<ciphertext-b64>
 */
export function encrypt(plain) {
  if (plain === null || plain === undefined || plain === '') return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', config.appSecret, iv);
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64'), tag.toString('base64'), ct.toString('base64')].join('.');
}

export function decrypt(payload) {
  if (!payload) return null;
  const parts = String(payload).split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      config.appSecret,
      Buffer.from(parts[1], 'base64'),
    );
    decipher.setAuthTag(Buffer.from(parts[2], 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(parts[3], 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}

/** Never log or return secrets: show only a safe hint. */
export function maskSecret(value, keep = 4) {
  if (!value) return '';
  const s = String(value);
  if (s.length <= keep * 2) return '••••';
  return `${s.slice(0, keep)}…${s.slice(-keep)}`;
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function hmac(value, key = config.appSecret) {
  return crypto.createHmac('sha256', key).update(String(value)).digest();
}

export function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
