import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const KEYLEN = 64;

/** scrypt password hashing (no native deps): scrypt$N$salt$hash */
export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw Object.assign(new Error('Password must be at least 8 characters'), { status: 400 });
  }
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password.normalize('NFKC'), salt, KEYLEN);
  return `scrypt$${salt.toString('base64')}$${derived.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const [scheme, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const derived = await scrypt(String(password).normalize('NFKC'), Buffer.from(saltB64, 'base64'), expected.length);
  return crypto.timingSafeEqual(expected, derived);
}

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const PASSWORD_SYMBOLS = '!@#$%+-_?';

/**
 * A random password that is guaranteed to satisfy passwordProblems(): it
 * always contains a letter and a digit and never relies on luck for that.
 * Modulo bias is irrelevant here (the alphabet is 57 characters and the sample
 * is one password), but the layout is: one digit, one symbol, then shuffle.
 */
export function generatePassword(len = 14) {
  const size = Math.max(10, len);
  const digits = '23456789';
  const pick = (alphabet, count) => {
    const bytes = crypto.randomBytes(count);
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  };
  const chars = [
    pick(PASSWORD_ALPHABET, size - 2),
    pick(digits, 1),
    pick(PASSWORD_SYMBOLS, 1),
  ].join('').split('');
  // Fisher-Yates with crypto bytes so the digit is not always last-but-one.
  const shuffle = crypto.randomBytes(chars.length);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = shuffle[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  const password = chars.join('');
  // Belt and braces: never hand out a password the studio would reject.
  return passwordProblems(password).length ? generatePassword(len) : password;
}

export function passwordProblems(password) {
  const problems = [];
  if (!password || password.length < 8) problems.push('at least 8 characters');
  if (!/[A-Za-z]/.test(password || '')) problems.push('one letter');
  if (!/[0-9]/.test(password || '')) problems.push('one number');
  return problems;
}
