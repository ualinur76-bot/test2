import 'server-only';
import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { sql, hasDb } from './db';
import { sha256 } from './http';

const PROD = process.env.NODE_ENV === 'production';
export const COOKIE = PROD ? '__Host-sid' : 'sid';
const MAX_AGE = 30 * 24 * 3600;
const ADMIN_WINDOW_MS = 12 * 3600 * 1000;

export function adminEmails() {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const isAdminEmail = (email) => Boolean(email) && adminEmails().includes(email.toLowerCase());

const cookieOpts = { httpOnly: true, secure: PROD, sameSite: 'lax', path: '/', maxAge: MAX_AGE };

// Новый токен при каждом входе. В базе хранится только его хэш
export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || null;
  const ua = (h.get('user-agent') || '').slice(0, 300);
  const jar = await cookies();
  const old = jar.get(COOKIE)?.value;
  if (old) await sql`DELETE FROM ch_sessions WHERE token_hash = ${sha256(old)}`;
  await sql`
    INSERT INTO ch_sessions (token_hash, user_id, expires_at, ip, user_agent)
    VALUES (${sha256(token)}, ${userId}, now() + interval '30 days', ${ip}, ${ua})`;
  await sql`UPDATE ch_users SET last_login_at = now() WHERE id = ${userId}`;
  jar.set(COOKIE, token, cookieOpts);
}

export async function getSession() {
  if (!hasDb()) return null;
  try {
    const token = (await cookies()).get(COOKIE)?.value;
    if (!token || token.length > 100) return null;
    const rows = await sql`
      SELECT s.token_hash, s.admin_verified_until, u.id, u.email, u.name, u.phone, u.avatar
      FROM ch_sessions s JOIN ch_users u ON u.id = s.user_id
      WHERE s.token_hash = ${sha256(token)} AND s.expires_at > now()`;
    const r = rows[0];
    if (!r) return null;
    const isAdmin = isAdminEmail(r.email);
    return {
      tokenHash: r.token_hash,
      isAdmin,
      adminVerified: isAdmin && r.admin_verified_until && new Date(r.admin_verified_until) > new Date(),
      user: { id: Number(r.id), email: r.email, name: r.name, phone: r.phone, avatar: r.avatar },
    };
  } catch (e) {
    console.error('session', e.message);
    return null;
  }
}

// Для публичных страниц: только безопасные поля, без признака админа
export async function getPublicUser() {
  const s = await getSession();
  if (!s) return null;
  return { name: s.user.name || '', email: s.user.email, phone: s.user.phone || '', avatar: s.user.avatar || '' };
}

export async function markAdminVerified(tokenHash) {
  const until = new Date(Date.now() + ADMIN_WINDOW_MS).toISOString();
  await sql`UPDATE ch_sessions SET admin_verified_until = ${until} WHERE token_hash = ${tokenHash}`;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`DELETE FROM ch_sessions WHERE token_hash = ${sha256(token)}`;
  jar.set(COOKIE, '', { ...cookieOpts, maxAge: 0 });
}

export async function upsertUser({ email, name, googleSub, avatar }) {
  // Сначала ищем по Google-аккаунту: так вход работает, даже если почта в Google поменялась
  if (googleSub) {
    const found = await sql`SELECT id FROM ch_users WHERE google_sub = ${googleSub}`;
    if (found.length) {
      await sql`UPDATE ch_users SET avatar = COALESCE(${avatar || null}, avatar), name = COALESCE(name, ${name || null}) WHERE id = ${found[0].id}`;
      return { id: Number(found[0].id), created: false };
    }
  }
  const rows = await sql`
    INSERT INTO ch_users (email, name, google_sub, avatar)
    VALUES (${email}, ${name || null}, ${googleSub || null}, ${avatar || null})
    ON CONFLICT (email) DO UPDATE SET
      name = COALESCE(ch_users.name, EXCLUDED.name),
      google_sub = COALESCE(ch_users.google_sub, EXCLUDED.google_sub),
      avatar = COALESCE(EXCLUDED.avatar, ch_users.avatar)
    RETURNING id, (xmax = 0) AS created`;
  return { id: Number(rows[0].id), created: Boolean(rows[0].created) };
}
