import { handler, readJson, json, fail, audit, ipOf, rateLimit } from '@/lib/http';
import { sql } from '@/lib/db';
import { getSession } from '@/lib/session';
import { nowInTz } from '@/lib/slots';

export const runtime = 'nodejs';

// Отмена своей записи. Чужие записи недоступны: проверяем владельца в самом запросе
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const s = await getSession();
  if (!s) return fail('Войдите в аккаунт', 401);
  await rateLimit(`cancel:user:${s.user.id}`, 10, 600);

  const id = Number(body.id);
  if (!Number.isSafeInteger(id) || id <= 0) return fail('Неверная запись');

  const today = nowInTz().day;
  const rows = await sql`
    UPDATE ch_bookings SET status = 'cancelled'
    WHERE id = ${id} AND user_id = ${s.user.id} AND status IN ('new', 'confirmed') AND day >= ${today}::date
    RETURNING id`;
  if (!rows.length) return fail('Эту запись нельзя отменить');
  await audit(s.user.email, 'booking.cancel_by_client', { id }, ipOf(req));
  return json({ ok: true });
});
