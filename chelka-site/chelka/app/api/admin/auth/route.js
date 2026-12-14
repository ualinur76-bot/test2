import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail, isCode } from '@/lib/validate';
import { isAdminEmail } from '@/lib/session';
import { issueCode, checkCode } from '@/lib/codes';
import { sendCode } from '@/lib/mail';
import { checkAdminPassword, adminPasswordSet, createAdminSession, destroyAdminSession } from '@/lib/admin';
import { notifyTelegram } from '@/lib/telegram';

export const runtime = 'nodejs';

const WRONG = 'Неверная почта или пароль';

// Вход в админку в два шага: почта владельца + пароль из Vercel, затем код из Gmail
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);

  if (body.step === 'logout') {
    await destroyAdminSession();
    return json({ ok: true });
  }

  const email = normEmail(body.email);

  if (body.step === 'password') {
    // 5 попыток с одного адреса за 10 минут и 20 попыток со всего интернета за 10 минут
    await rateLimit(`admin:pass:ip:${ip}`, 5, 600);
    await rateLimit('admin:pass:all', 20, 600);
    if (!adminPasswordSet()) return fail('В Vercel не задан ADMIN_PASSWORD (от 10 символов)', 500);
    const ok = Boolean(email) && isAdminEmail(email) && checkAdminPassword(body.password);
    if (!ok) {
      await audit(email || 'unknown', 'admin.password_wrong', {}, ip);
      return fail(WRONG);
    }
    await rateLimit(`send:mail30:${email}`, 1, 30);
    const code = await issueCode(email, 'admin');
    await sendCode(email, code, 'admin');
    await audit(email, 'admin.code_sent', {}, ip);
    return json({ ok: true });
  }

  if (body.step === 'code') {
    await rateLimit(`admin:code:ip:${ip}`, 10, 600);
    const code = String(body.code || '').replace(/\D/g, '');
    if (!email || !isAdminEmail(email) || !isCode(code)) return fail('Введите 6 цифр из письма');
    const res = await checkCode(email, 'admin', code);
    if (!res.ok) {
      await audit(email, 'admin.code_wrong', {}, ip);
      return fail(res.error);
    }
    await createAdminSession(email);
    await audit(email, 'admin.login', {}, ip);
    await notifyTelegram(`Вход в админ-панель: ${email}, IP ${ip}`);
    return json({ ok: true });
  }

  return fail('Неверный запрос');
});
