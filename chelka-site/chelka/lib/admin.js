import 'server-only';
import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { sql, hasDb } from './db';
import { sha256, hmac, safeEqual } from './http';
import { isAdminEmail } from './session';
import { OWNER_PERMS, cleanPerms } from './roles';

// Вход в админку отдельный от клиентского: своя cookie, своя таблица, 12 часов
const PROD = process.env.NODE_ENV === 'production';
const COOKIE = PROD ? '__Host-adm' : 'adm';
const HOURS = 12;

export function adminPasswordSet() {
  return (process.env.ADMIN_PASSWORD || '').trim().length >= 10;
}

// Сравниваем подписи, а не сами строки: время проверки не зависит от того, сколько символов совпало
export function checkAdminPassword(pass) {
  const real = (process.env.ADMIN_PASSWORD || '').trim();
  if (real.length < 10 || typeof pass !== 'string' || pass.length > 200) return false;
  return safeEqual(hmac(`admin:${pass}`), hmac(`admin:${real}`));
}

export async function createAdminSession(email) {
  const token = crypto.randomBytes(32).toString('base64url');
  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || null;
  const ua = (h.get('user-agent') || '').slice(0, 300);
  await sql`
    INSERT INTO ch_admin_sessions (token_hash, email, expires_at, ip, user_agent)
    VALUES (${sha256(token)}, ${email}, now() + make_interval(hours => ${HOURS}), ${ip}, ${ua})`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: PROD, sameSite: 'strict', path: '/', maxAge: HOURS * 3600 });
}

export async function getAdminSession() {
  if (!hasDb()) return null;
  try {
    const token = (await cookies()).get(COOKIE)?.value;
    if (!token || token.length > 100) return null;
    const [row] = await sql`SELECT email FROM ch_admin_sessions WHERE token_hash = ${sha256(token)} AND expires_at > now()`;
    if (!row) return null;
    // Роль проверяется при каждом запросе: если помощника отключили или убрали из команды, доступ пропадает сразу
    const who = await whoIs(row.email);
    if (!who) return null;
    return { email: row.email, ...who };
  } catch (e) {
    console.error('admin session', e.message);
    return null;
  }
}

export async function destroyAdminSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`DELETE FROM ch_admin_sessions WHERE token_hash = ${sha256(token)}`;
  jar.set(COOKIE, '', { httpOnly: true, secure: PROD, sameSite: 'strict', path: '/', maxAge: 0 });
}

// Кто этот человек в админке: владелец, помощник из команды или никто. Права читаются из базы при каждом запросе
export async function whoIs(email) {
  if (!email) return null;
  if (isAdminEmail(email)) return { owner: true, title: 'Владелец', perms: OWNER_PERMS };
  const [m] = await sql`SELECT role, perms FROM ch_team WHERE email = ${email.toLowerCase()} AND active`;
  return m ? { owner: false, title: m.role || 'Помощник', perms: cleanPerms(m.perms) } : null;
}

// Для маршрутов API: сессия, только если у роли есть нужное право
export async function requirePerm(perm) {
  const s = await getAdminSession();
  return s && s.perms.includes(perm) ? s : null;
}
