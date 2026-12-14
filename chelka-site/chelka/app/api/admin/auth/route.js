import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail } from '@/lib/validate';
import { isAdminEmail } from '@/lib/session';
import { checkAdminPassword, adminPasswordSet, createAdminSession, destroyAdminSession } from '@/lib/admin';
import { notifyTelegram } from '@/lib/telegram';

export const runtime = 'nodejs';

const WRONG = 'Неверная почта или пароль';

// Вход в админку: почта владельца и пароль админки, только на секретном адресе
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);

  if (body.step === 'logout') {
    await destroyAdminSession();
    return json({ ok: true });
  }

  if (body.step !== 'password') return fail('Неверный запрос');

  // Жёсткий лимит: 5 попыток с одного адреса за 10 минут и 20 попыток со всего интернета за 10 минут
  await rateLimit(`admin:pass:ip:${ip}`, 5, 600);
  await rateLimit('admin:pass:all', 20, 600);
  if (!adminPasswordSet()) return fail('В Vercel не задан ADMIN_PASSWORD (от 10 символов)', 500);

  const email = normEmail(body.email);
  const ok = Boolean(email) && isAdminEmail(email) && checkAdminPassword(body.password);
  if (!ok) {
    await audit(email || 'unknown', 'admin.password_wrong', {}, ip);
    return fail(WRONG);
  }

  await createAdminSession(email);
  await audit(email, 'admin.login', {}, ip);
  await notifyTelegram(`Вход в админ-панель: ${email}, IP ${ip}`);
  return json({ ok: true });
});
