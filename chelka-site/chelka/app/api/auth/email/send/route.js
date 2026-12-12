import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { normEmail, cleanName } from '@/lib/validate';
import { issueCode } from '@/lib/codes';
import { sendCode } from '@/lib/mail';
import { getSession } from '@/lib/session';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);
  const purpose = body.purpose === 'admin' ? 'admin' : 'login';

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

  const code = await issueCode(email, purpose, cleanName(body.name) || null);
  await sendCode(email, code, purpose);
  if (purpose === 'admin') await audit(email, 'admin.code_sent', {}, ip);
  return json({ ok: true });
});
