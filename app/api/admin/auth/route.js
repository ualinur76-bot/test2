import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail, isCode } from '@/lib/validate';
import { isAdminEmail } from '@/lib/session';
import { issueCode, checkCode } from '@/lib/codes';
import { sendCode } from '@/lib/mail';
import { sql } from '@/lib/db';
import { checkAdminPassword, adminPasswordSet, createAdminSession, destroyAdminSession, whoIs } from '@/lib/admin';
import { notifyTelegram } from '@/lib/telegram';

export const runtime = 'nodejs';

const WRONG = 'Неверная почта или пароль';

// Вход в админку.
// Владелец: Gmail → пароль из Vercel → код из письма.
// Помощник из команды: Gmail → код из письма (пароля у помощников нет, вход подтверждает их Gmail)
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);

  if (body.step === 'logout') {
    await destroyAdminSession();
    return json({ ok: true });
  }

  const email = normEmail(body.email);

  if (body.step === 'start') {
    await rateLimit(`admin:start:ip:${ip}`, 10, 600);
    if (!email) return fail('Введите Gmail');
    const who = await whoIs(email);
    if (who && !who.owner) {
      await rateLimit(`send:mail30:${email}`, 1, 30);
      await rateLimit(`send:mailh:${email}`, 10, 3600);
      await sendCode(email, await issueCode(email, 'admin'), 'admin');
      await audit(email, 'admin.code_sent', { team: true }, ip);
      return json({ ok: true, next: 'code' });
    }
    // Владельцу и любой чужой почте отвечаем одинаково: по ответу нельзя понять, чья это почта
    return json({ ok: true, next: 'password' });
  }

  if (body.step === 'password') {
    await rateLimit(`admin:pass:ip:${ip}`, 5, 600);
    await rateLimit('admin:pass:all', 20, 600);
    if (!adminPasswordSet()) return fail('В Vercel не задан ADMIN_PASSWORD (от 10 символов)', 500);
    const ok = Boolean(email) && isAdminEmail(email) && checkAdminPassword(body.password);
    if (!ok) {
      await audit(email || 'unknown', 'admin.password_wrong', {}, ip);
      return fail(WRONG);
    }
    await rateLimit(`send:mail30:${email}`, 1, 30);
    await rateLimit(`send:mailh:${email}`, 10, 3600);
    await sendCode(email, await issueCode(email, 'admin'), 'admin');
    await audit(email, 'admin.code_sent', { role: 'owner' }, ip);
    return json({ ok: true });
  }

  if (body.step === 'code') {
    await rateLimit(`admin:code:ip:${ip}`, 10, 600);
    const code = String(body.code || '').replace(/\D/g, '');
    const who = await whoIs(email);
    if (!email || !who || !isCode(code)) return fail('Неверный код');
    const res = await checkCode(email, 'admin', code);
    if (!res.ok) {
      await audit(email, 'admin.code_wrong', {}, ip);
      return fail(res.error);
    }
    await createAdminSession(email);
    if (!who.owner) await sql`UPDATE ch_team SET last_login_at = now() WHERE email = ${email}`;
    await audit(email, 'admin.login', { title: who.title }, ip);
    await notifyTelegram(`Вход в админ-панель: ${email} (${who.title}), IP ${ip}`);
    return json({ ok: true });
  }

  return fail('Неверный запрос');
});
