import { handler, readJson, rateLimit, ipOf, json, fail } from '@/lib/http';
import { normEmail, isCode } from '@/lib/validate';
import { checkCode, issueTicket } from '@/lib/codes';
import { isAdminEmail } from '@/lib/session';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);
  await rateLimit(`verify:ip:${ip}`, 30, 300);

  const code = String(body.code || '').replace(/\D/g, '');
  if (!isCode(code)) return fail('Введите 6 цифр из письма');

  const purpose = body.purpose === 'reset' ? 'reset' : 'register';
  const email = normEmail(body.email);
  if (!email || isAdminEmail(email)) return fail('Проверьте адрес почты');
  const res = await checkCode(email, purpose, code);
  if (!res.ok) return fail(res.error);

  // Почта подтверждена: выдаём билет, по которому можно один раз задать пароль
  const ticket = await issueTicket(email, purpose);
  return json({ ok: true, ticket, name: res.name || '' });
});
