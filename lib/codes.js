import 'server-only';
import crypto from 'node:crypto';
import { sql } from './db';
import { hmac, safeEqual } from './http';

const MAX_ATTEMPTS = 5;

// Код из 6 цифр живёт 10 минут. В базе только HMAC-подпись, сам код не хранится
export async function issueCode(email, purpose, name = null) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await sql`UPDATE ch_email_codes SET used_at = now() WHERE email = ${email} AND purpose = ${purpose} AND used_at IS NULL`;
  await sql`
    INSERT INTO ch_email_codes (email, purpose, code_hash, name, expires_at)
    VALUES (${email}, ${purpose}, ${hmac(`${email}:${purpose}:${code}`)}, ${name}, now() + interval '10 minutes')`;
  return code;
}

export async function checkCode(email, purpose, code) {
  const rows = await sql`
    SELECT id, code_hash, attempts, name FROM ch_email_codes
    WHERE email = ${email} AND purpose = ${purpose} AND used_at IS NULL AND expires_at > now()
    ORDER BY created_at DESC LIMIT 1`;
  const row = rows[0];
  if (!row) return { ok: false, error: 'Код устарел. Запросите новый' };
  if (row.attempts >= MAX_ATTEMPTS) {
    await sql`UPDATE ch_email_codes SET used_at = now() WHERE id = ${row.id}`;
    return { ok: false, error: 'Слишком много попыток. Запросите новый код' };
  }
  if (!safeEqual(row.code_hash, hmac(`${email}:${purpose}:${code}`))) {
    await sql`UPDATE ch_email_codes SET attempts = attempts + 1 WHERE id = ${row.id}`;
    return { ok: false, error: 'Неверный код' };
  }
  const used = await sql`UPDATE ch_email_codes SET used_at = now() WHERE id = ${row.id} AND used_at IS NULL RETURNING id`;
  if (!used.length) return { ok: false, error: 'Код уже использован' };
  return { ok: true, name: row.name };
}

// После подтверждения кода выдаём одноразовый «билет» на 15 минут, чтобы задать пароль
export async function issueTicket(email, purpose) {
  const ticket = crypto.randomBytes(32).toString('base64url');
  const p = `${purpose}_ticket`;
  await sql`UPDATE ch_email_codes SET used_at = now() WHERE email = ${email} AND purpose = ${p} AND used_at IS NULL`;
  await sql`
    INSERT INTO ch_email_codes (email, purpose, code_hash, expires_at)
    VALUES (${email}, ${p}, ${hmac(`${email}:${p}:${ticket}`)}, now() + interval '15 minutes')`;
  return ticket;
}

export const checkTicket = (email, purpose, ticket) => checkCode(email, `${purpose}_ticket`, ticket);
