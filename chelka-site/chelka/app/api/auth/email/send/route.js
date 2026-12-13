import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail, cleanName } from '@/lib/validate';
import { issueCode } from '@/lib/codes';
import { sendCode } from '@/lib/mail';
import { getSession } from '@/lib/session';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// Код на почту нужен для трёх вещей: регистрация, смена пароля, вход в админку
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);
  const purpose = ['register', 'reset', 'admin'].includes(body.purpose) ? body.purpose : null;
  if (!purpose) return fail('Неверный запрос');

  let email;
  if (purpose === 'admin') {
    // Код для админки уходит только на почту уже вошедшего владельца
    const s = await getSession();
    if (!s?.isAdmin) return fail('Нет доступа', 404);
    email = s.user.email;
  } else {
    email = normEmail(body.email);
    if (!email) return fail('Проверьте адрес почты');
  }

  await rateLimit(`send:ip:${ip}`, 10, 900);
  await rateLimit(`send:mail:${email}`, 3, 600);

  const [user] = await sql`SELECT id, password_hash FROM users WHERE email = ${email}`;
  if (purpose === 'register' && user?.password_hash) {
    return fail('С этой почтой уже есть аккаунт. Войдите или восстановите пароль', 409);
  }
  // Для сброса не сообщаем, есть ли такая почта: ответ одинаковый, письмо уходит только владельцу аккаунта
  if (purpose === 'reset' && !user) return json({ ok: true });

  const code = await issueCode(email, purpose, purpose === 'register' ? cleanName(body.name) || null : null);
  await sendCode(email, code, purpose);
  if (purpose === 'admin') await audit(email, 'admin.code_sent', {}, ip);
  return json({ ok: true });
});
