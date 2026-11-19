/**
 * Password and session mechanics. These are the guarantees the studio's own
 * login flow depends on, so they are tested directly rather than through HTTP.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePassword, passwordProblems, hashPassword, verifyPassword } from '../lib/passwords.js';
import { encrypt, decrypt, maskSecret } from '../lib/crypto.js';

test('generated passwords always satisfy the studio password policy', () => {
  // This was a real bug: a 14-character random string could come out with no
  // digit, and creating a user then failed with "Password needs one number".
  for (let i = 0; i < 5000; i += 1) {
    const password = generatePassword(14);
    assert.equal(password.length, 14);
    assert.deepEqual(passwordProblems(password), [], `policy rejected ${password}`);
    assert.match(password, /[0-9]/);
    assert.match(password, /[A-Za-z]/);
  }
});

test('generated passwords are unique and not sequential', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i += 1) seen.add(generatePassword(14));
  assert.equal(seen.size, 2000);
});

test('password hashing is salted, slow-path scrypt and verifiable', async () => {
  const hash = await hashPassword('CorrectHorse1!');
  assert.match(hash, /^scrypt\$/);
  assert.equal(await verifyPassword('CorrectHorse1!', hash), true);
  assert.equal(await verifyPassword('correcthorse1!', hash), false);
  const again = await hashPassword('CorrectHorse1!');
  assert.notEqual(hash, again, 'each hash must use a fresh salt');
});

test('secrets round-trip through AES-256-GCM and never decrypt with tampering', () => {
  const secret = 'EAAB-super-secret-page-token';
  const stored = encrypt(secret);
  assert.ok(!stored.includes(secret), 'the ciphertext must not contain the plaintext');
  assert.equal(decrypt(stored), secret);
  const tampered = `${stored.slice(0, -2)}aa`;
  assert.notEqual(decrypt(tampered), secret);
  assert.equal(maskSecret(secret), `${secret.slice(0, 4)}…${secret.slice(-4)}`);
  assert.equal(maskSecret(''), '');
});
