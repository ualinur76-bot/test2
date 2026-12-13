import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail, cleanName } from '@/lib/validate';
import { checkTicket } from '@/lib/codes';
import { hashPassword, passwordProblem } from '@/lib/password';
import { createSession, isAdminEmail } from '@/lib/session';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// Последний шаг регистрации или сброса: задать пароль по билету из подтверждённой почты
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);
  await rateLimit(`password:ip:${ip}`, 20, 300);

  const purpose = body.purpose === 'reset' ? 'reset' : 'register';
  const email = normEmail(body.email);
  const ticket = String(body.ticket || '');
  if (!email || isAdminEmail(email) || ticket.length < 20 || ticket.length > 100) return fail('Подтвердите почту заново');

  const problem = passwordProblem(body.password, email);
  if (problem) return fail(problem);

  const res = await checkTicket(email, purpose, ticket);
  if (!res.ok) return fail('Время вышло. Подтвердите почту заново');

  const hash = await hashPassword(body.password);
  const name = cleanName(body.name) || null;

  const [user] = await sql`
    INSERT INTO ch_users (email, name, password_hash, password_changed_at)
    VALUES (${email}, ${name}, ${hash}, now())
    ON CONFLICT (email) DO UPDATE SET
      password_hash = EXCLUDED.password_hash,
      password_changed_at = now(),
      name = COALESCE(ch_users.name, EXCLUDED.name)
    RETURNING id, (xmax = 0) AS created`;
  const userId = Number(user.id);

  // После смены пароля выходим со всех других устройств
  if (purpose === 'reset') await sql`DELETE FROM ch_sessions WHERE user_id = ${userId}`;
  await createSession(userId);
  await audit(email, purpose === 'reset' ? 'user.password_reset' : 'user.register', { via: 'email' }, ip);
  return json({ ok: true });
});
