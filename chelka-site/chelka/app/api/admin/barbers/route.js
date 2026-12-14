import crypto from 'node:crypto';
import { handler, readJson, json, fail, audit, ipOf } from '@/lib/http';
import { sql } from '@/lib/db';
import { getAdminSession } from '@/lib/admin';
import { parseBarber, validId } from '@/lib/adminValidate';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req, 8000);
  const s = await getAdminSession();
  if (!s) return fail('Not found', 404);

  if (body.action === 'save') {
    const { value: v, error } = parseBarber(body.item);
    if (error) return fail(error);
    let id = body.item?.id;
    if (id) {
      if (!validId(id)) return fail('Неверный сотрудник');
      const rows = await sql`
        UPDATE ch_barbers SET name = ${v.name}, gen = ${v.gen}, role = ${v.role}, exp = ${v.exp}, note = ${v.note}, phone = ${v.phone},
          photo = ${v.photo}, cats = ${v.cats}, days = ${v.days}, active = ${v.active}, sort = ${v.sort}
        WHERE id = ${id} RETURNING id`;
      if (!rows.length) return fail('Сотрудник не найден', 404);
    } else {
      id = `b-${crypto.randomBytes(4).toString('hex')}`;
      await sql`
        INSERT INTO ch_barbers (id, name, gen, role, exp, note, phone, photo, cats, days, active, sort)
        VALUES (${id}, ${v.name}, ${v.gen}, ${v.role}, ${v.exp}, ${v.note}, ${v.phone}, ${v.photo}, ${v.cats}, ${v.days}, ${v.active}, ${v.sort})`;
    }
    await audit(s.email, 'admin.barber_save', { id, name: v.name }, ipOf(req));
    return json({ ok: true, id });
  }

  if (body.action === 'delete') {
    const id = body.id;
    if (!validId(id)) return fail('Неверный сотрудник');
    // Если у сотрудника есть записи, не удаляем, а скрываем: история посещений сохранится
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM ch_bookings WHERE master_id = ${id}`;
    if (n) await sql`UPDATE ch_barbers SET active = false WHERE id = ${id}`;
    else await sql`DELETE FROM ch_barbers WHERE id = ${id}`;
    await audit(s.email, n ? 'admin.barber_hide' : 'admin.barber_delete', { id }, ipOf(req));
    return json({ ok: true, hidden: Boolean(n) });
  }

  return fail('Неверный запрос');
});
