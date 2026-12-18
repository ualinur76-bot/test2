import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail } from '@/lib/validate';
import { verifyPassword } from '@/lib/password';
import { createSession, isAdminEmail, upsertUser } from '@/lib/session';
import { checkAdminPassword } from '@/lib/admin';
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

  // Почта владельца: в личный кабинет пускает пароль из Vercel (ADMIN_PASSWORD). Админка открывается отдельно, по своему адресу
  if (isAdminEmail(email)) {
    // Тот же пароль открывает первый шаг админки, поэтому и лимиты такие же строгие
    await rateLimit(`admin:pass:ip:${ip}`, 5, 600);
    await rateLimit('admin:pass:all', 20, 600);
    await verifyPassword(password, null);
    if (!checkAdminPassword(password)) {
      await audit(email, 'user.login_failed', { owner: true }, ip);
      return fail(WRONG);
    }
    const owner = await upsertUser({ email });
    await createSession(owner.id);
    await audit(email, 'user.login', { via: 'password', owner: true }, ip);
    return json({ ok: true });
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
