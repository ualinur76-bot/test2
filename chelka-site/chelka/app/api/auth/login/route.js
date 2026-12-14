import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail } from '@/lib/validate';
import { verifyPassword } from '@/lib/password';
import { createSession, isAdminEmail } from '@/lib/session';
import { checkAdminPassword } from '@/lib/admin';
import { issueCode } from '@/lib/codes';
import { sendCode } from '@/lib/mail';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

const WRONG = 'Неверная почта или пароль';

// Вход по почте и паролю. Ошибка одна и та же, чтобы нельзя было узнать, какие почты зарегистрированы
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);
  const email = normEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password || password.length > 128) return fail(WRONG);

  await rateLimit(`login:ip:${ip}`, 20, 300);
  await rateLimit(`login:mail:${email}`, 8, 300);

  // Почта владельца + пароль админки: отправляем код из Gmail, после него откроется админ-панель
  if (isAdminEmail(email)) {
    await rateLimit(`admin:pass:ip:${ip}`, 5, 600);
    if (!checkAdminPassword(password)) {
      await audit(email, 'admin.password_wrong', { via: 'login' }, ip);
      return fail(WRONG);
    }
    await rateLimit(`send:mail30:${email}`, 1, 30);
    const code = await issueCode(email, 'admin');
    await sendCode(email, code, 'admin');
    await audit(email, 'admin.code_sent', { via: 'login' }, ip);
    return json({ ok: true, admin: true });
  }

  const [user] = await sql`SELECT id, password_hash FROM ch_users WHERE email = ${email}`;
  const ok = await verifyPassword(password, user?.password_hash);
  if (!ok) {
    await audit(email, 'user.login_failed', {}, ip);
    return fail(WRONG);
  }

  await createSession(Number(user.id));
  await audit(email, 'user.login', { via: 'password' }, ip);
  return json({ ok: true });
});
