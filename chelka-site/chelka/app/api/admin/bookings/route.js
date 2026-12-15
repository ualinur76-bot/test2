import { handler, readJson, json, fail, audit, ipOf } from '@/lib/http';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/admin';

export const runtime = 'nodejs';

const STATUSES = ['new', 'confirmed', 'done', 'cancelled', 'no_show'];

export const PATCH = handler(async (req) => {
  const body = await readJson(req);
  const s = await requirePerm('bookings.edit');
  // Для посторонних админки не существует: 404 вместо 403
  if (!s) return fail('Not found', 404);

  const id = Number(body.id);
  const status = String(body.status || '');
  if (!Number.isSafeInteger(id) || id <= 0 || !STATUSES.includes(status)) return fail('Неверные данные');

  try {
    const rows = await sql`UPDATE ch_bookings SET status = ${status} WHERE id = ${id} RETURNING id`;
    if (!rows.length) return fail('Запись не найдена', 404);
  } catch (e) {
    if (e.code === '23505' || e.code === '23P01') return fail('На это время уже есть другая запись', 409);
    throw e;
  }
  await audit(s.email, 'admin.booking_status', { id, status }, ipOf(req));
  return json({ ok: true });
});
