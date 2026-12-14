import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { sql } from './db';
import { sha256 } from './http';

// Гостевая запись: браузер получает секретный ключ в защищённой cookie (JS его не видит).
// Привязать запись к аккаунту можно только с того же устройства, где её сделали
const PROD = process.env.NODE_ENV === 'production';
const COOKIE = PROD ? '__Host-claim' : 'claim';
const opts = { httpOnly: true, secure: PROD, sameSite: 'lax', path: '/', maxAge: 60 * 24 * 3600 };

async function readTokens() {
  const raw = (await cookies()).get(COOKIE)?.value || '';
  return raw.split('.').filter((t) => /^[\w-]{43}$/.test(t)).slice(-10);
}

export async function newClaim() {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokens = [...(await readTokens()), token].slice(-10);
  (await cookies()).set(COOKIE, tokens.join('.'), opts);
  return sha256(token);
}

export async function guestPrefill() {
  const tokens = await readTokens();
  if (!tokens.length) return null;
  const [row] = await sql`
    SELECT name, phone FROM ch_bookings
    WHERE user_id IS NULL AND claim_hash = ANY(${tokens.map(sha256)})
    ORDER BY created_at DESC LIMIT 1`;
  return row ? { name: row.name, phone: row.phone } : null;
}

// Вызывается после любого входа или регистрации
export async function claimGuestBookings(userId) {
  const tokens = await readTokens();
  if (!tokens.length) return 0;
  const rows = await sql`
    UPDATE ch_bookings SET user_id = ${userId}, claim_hash = NULL
    WHERE user_id IS NULL AND claim_hash = ANY(${tokens.map(sha256)})
    RETURNING name, phone`;
  if (rows.length) {
    await sql`UPDATE ch_users SET name = COALESCE(name, ${rows[0].name}), phone = COALESCE(phone, ${rows[0].phone}) WHERE id = ${userId}`;
  }
  (await cookies()).set(COOKIE, '', { ...opts, maxAge: 0 });
  return rows.length;
}
