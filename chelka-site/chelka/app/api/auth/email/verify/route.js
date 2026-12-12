import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail, isCode } from '@/lib/validate';
import { checkCode } from '@/lib/codes';
import { getSession, createSession, upsertUser, markAdminVerified } from '@/lib/session';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);
  await rateLimit(`verify:ip:${ip}`, 20, 900);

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

  const email = normEmail(body.email);
  if (!email) return fail('Проверьте адрес почты');
  const res = await checkCode(email, 'login', code);
  if (!res.ok) return fail(res.error);

  const user = await upsertUser({ email, name: res.name });
  await createSession(user.id);
  await audit(email, user.created ? 'user.register' : 'user.login', { via: 'email' }, ip);
  return json({ ok: true });
});
