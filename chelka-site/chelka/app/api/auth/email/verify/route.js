import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail, isCode } from '@/lib/validate';
import { checkCode, issueTicket } from '@/lib/codes';
import { getSession, markAdminVerified } from '@/lib/session';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);
  await rateLimit(`verify:ip:${ip}`, 30, 300);

  const code = String(body.code || '').replace(/\D/g, '');
  if (!isCode(code)) return fail('Введите 6 цифр из письма');

  if (body.purpose === 'admin') {
    const s = await getSession();
    if (!s?.isAdmin) return fail('Нет доступа', 404);
    const res = await checkCode(s.user.email, 'admin', code);
    if (!res.ok) {
      await audit(s.user.email, 'admin.code_wrong', {}, ip);
      return fail(res.error);
    }
    await markAdminVerified(s.tokenHash);
    await audit(s.user.email, 'admin.verified', {}, ip);
    return json({ ok: true });
  }

  const purpose = body.purpose === 'reset' ? 'reset' : 'register';
  const email = normEmail(body.email);
  if (!email) return fail('Проверьте адрес почты');
  const res = await checkCode(email, purpose, code);
  if (!res.ok) return fail(res.error);

  // Почта подтверждена: выдаём билет, по которому можно один раз задать пароль
  const ticket = await issueTicket(email, purpose);
  return json({ ok: true, ticket, name: res.name || '' });
});
