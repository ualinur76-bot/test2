import { handler, readJson, rateLimit, ipOf, json, fail } from '@/lib/http';
import { normEmail, isCode } from '@/lib/validate';
import { checkCode, issueTicket } from '@/lib/codes';
import { isAdminEmail, createSession, upsertUser } from '@/lib/session';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);
  await rateLimit(`verify:ip:${ip}`, 30, 300);

  const code = String(body.code || '').replace(/\D/g, '');
  if (!isCode(code)) return fail('Введите 6 цифр из письма');

  const purpose = ['reset', 'login'].includes(body.purpose) ? body.purpose : 'register';
  const email = normEmail(body.email);
  if (!email || (isAdminEmail(email) && purpose !== 'login')) return fail('Проверьте адрес почты');
  const res = await checkCode(email, purpose, code);
  if (!res.ok) return fail(res.error);

  // Вход по коду: аккаунт уже есть, сразу входим
  if (purpose === 'login') {
    let [user] = await sql`SELECT id FROM ch_users WHERE email = ${email}`;
    if (!user && isAdminEmail(email)) user = await upsertUser({ email });
    if (!user) return fail('Неверный код');
    await createSession(Number(user.id));
    return json({ ok: true, loggedIn: true });
  }

  // Почта подтверждена: выдаём билет, по которому можно один раз задать пароль
  const ticket = await issueTicket(email, purpose);
  return json({ ok: true, ticket, name: res.name || '' });
});
