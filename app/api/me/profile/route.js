import { handler, readJson, json, fail, audit, ipOf, rateLimit } from '@/lib/http';
import { sql } from '@/lib/db';
import { getSession, destroySession } from '@/lib/session';
import { cleanName, normPhone } from '@/lib/validate';

export const runtime = 'nodejs';

// Меняются только имя и телефон. Почту, роль и прочие поля так изменить нельзя (защита от mass assignment)
export const PATCH = handler(async (req) => {
  const body = await readJson(req);
  const s = await getSession();
  if (!s) return fail('Войдите в аккаунт', 401);
  await rateLimit(`me:profile:${s.user.id}`, 10, 600);

  const name = cleanName(body.name);
  if (name.length < 2) return fail('Введите имя');
  const phone = body.phone ? normPhone(body.phone) : null;
  if (body.phone && !phone) return fail('Проверьте номер телефона');

  await sql`UPDATE ch_users SET name = ${name}, phone = ${phone} WHERE id = ${s.user.id}`;
  await audit(s.user.email, 'user.profile_update', {}, ipOf(req));
  return json({ ok: true });
});

// Удаление аккаунта по просьбе клиента. Записи остаются у салона без привязки к аккаунту
export const DELETE = handler(async (req) => {
  const body = await readJson(req);
  const s = await getSession();
  if (!s) return fail('Войдите в аккаунт', 401);
  if (body.confirm !== 'УДАЛИТЬ') return fail('Введите слово УДАЛИТЬ');
  await sql`DELETE FROM ch_users WHERE id = ${s.user.id}`;
  await audit(s.user.email, 'user.deleted', {}, ipOf(req));
  await destroySession();
  return json({ ok: true });
});
