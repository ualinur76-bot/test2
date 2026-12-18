import 'server-only';
import crypto from 'node:crypto';

// Пароли храним только как хэш scrypt с уникальной солью. Сам пароль нигде не сохраняется
const N = 32768;
const R = 8;
const P = 1;
const LEN = 64;
const MAXMEM = 128 * N * R * 2;

const scrypt = (pass, salt, n = N, r = R, p = P) =>
  new Promise((ok, fail) =>
    crypto.scrypt(pass.normalize('NFKC'), salt, LEN, { N: n, r, p, maxmem: MAXMEM }, (e, key) => (e ? fail(e) : ok(key))),
  );

export async function hashPassword(pass) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pass, salt);
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

// Пустой хэш для несуществующих почт: проверка идёт столько же времени, и нельзя угадать, есть ли аккаунт
const DUMMY = `scrypt$${N}$${R}$${P}$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(LEN).toString('base64')}`;

export async function verifyPassword(pass, stored) {
  const parts = (stored || DUMMY).split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, n, r, p, salt, hash] = parts;
  const key = await scrypt(pass, Buffer.from(salt, 'base64'), Number(n), Number(r), Number(p));
  const want = Buffer.from(hash, 'base64');
  const ok = key.length === want.length && crypto.timingSafeEqual(key, want);
  return Boolean(stored) && ok;
}

export { passwordProblem } from './validate';
