import 'server-only';
import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { sql } from './db';

export const json = (data, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export const fail = (error, status = 400) => json({ ok: false, error }, status);

export function siteUrl(req) {
  return (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, '');
}

export function ipOf(req) {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';
}

// Защита от CSRF: запрос должен прийти с нашего же сайта и в формате JSON
export function sameOrigin(req) {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  let host;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  if (host === req.headers.get('host')) return true;
  try {
    return process.env.SITE_URL ? host === new URL(process.env.SITE_URL).host : false;
  } catch {
    return false;
  }
}

export async function readJson(req, max = 4000) {
  if (!sameOrigin(req)) throw new HttpError('Запрос отклонён', 403);
  const type = req.headers.get('content-type') || '';
  if (!type.startsWith('application/json')) throw new HttpError('Неверный формат', 415);
  const text = await req.text();
  if (text.length > max) throw new HttpError('Слишком большой запрос', 413);
  try {
    const data = JSON.parse(text || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new HttpError('Неверный формат', 400);
  }
}

export class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Ограничение частоты: не даёт перебирать коды и засыпать базу заявками
export async function rateLimit(name, limit, windowSec) {
  // Префикс v2: старые блокировки после обновления больше не действуют
  const key = `v2:${name}`;
  const rows = await sql`
    INSERT INTO ch_rate_limits (key, count, reset_at)
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSec}))
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN ch_rate_limits.reset_at < now() THEN 1 ELSE ch_rate_limits.count + 1 END,
      reset_at = CASE WHEN ch_rate_limits.reset_at < now() THEN now() + make_interval(secs => ${windowSec}) ELSE ch_rate_limits.reset_at END
    RETURNING count, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (reset_at - now()))))::int AS wait`;
  // Иногда чистим старые записи, чтобы таблицы не росли
  if (Math.random() < 0.02) {
    await sql`DELETE FROM ch_rate_limits WHERE reset_at < now() - interval '1 day'`;
    await sql`DELETE FROM ch_email_codes WHERE created_at < now() - interval '2 days'`;
    await sql`DELETE FROM ch_sessions WHERE expires_at < now()`;
    await sql`DELETE FROM ch_admin_sessions WHERE expires_at < now()`;
    await sql`DELETE FROM ch_audit_log WHERE created_at < now() - interval '180 days'`;
  }
  if (rows[0].count > limit) {
    const w = Number(rows[0].wait) || windowSec;
    const text = w < 60 ? `${w} сек` : `${Math.ceil(w / 60)} мин`;
    throw new HttpError(`Слишком много попыток. Подождите ${text}`, 429);
  }
}

export function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('AUTH_SECRET должен быть не короче 32 символов');
  return s;
}

export const hmac = (value) => crypto.createHmac('sha256', secret()).update(value).digest('hex');
export const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function audit(actor, action, meta, ip) {
  try {
    await sql`INSERT INTO ch_audit_log (actor, action, meta, ip) VALUES (${actor}, ${action}, ${JSON.stringify(meta || {})}::jsonb, ${ip || null})`;
  } catch (e) {
    console.error('audit failed', e.message);
  }
}

// Общая обёртка: никаких подробностей ошибок наружу
export function handler(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.message, e.status);
      console.error(e);
      return fail('Что-то пошло не так. Попробуйте ещё раз', 500);
    }
  };
}
