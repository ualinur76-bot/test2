import crypto from 'node:crypto';
import { handler, readJson, json, fail, audit, ipOf } from '@/lib/http';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/admin';
import { parseService, validId } from '@/lib/adminValidate';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req, 8000);
  const s = await requirePerm('services');
  if (!s) return fail('Not found', 404);

  if (body.action === 'save') {
    const { value: v, error } = parseService(body.item);
    if (error) return fail(error);
    let id = body.item?.id;
    if (id) {
      if (!validId(id)) return fail('Неверная услуга');
      const rows = await sql`
        UPDATE ch_services SET cat = ${v.cat}, name = ${v.name}, descr = ${v.desc}, price = ${v.price}, dur = ${v.dur},
          photo = ${v.photo}, hit = ${v.hit}, is_from = ${v.from}, active = ${v.active}, sort = ${v.sort}
        WHERE id = ${id} RETURNING id`;
      if (!rows.length) return fail('Услуга не найдена', 404);
    } else {
      id = `s-${crypto.randomBytes(4).toString('hex')}`;
      await sql`
        INSERT INTO ch_services (id, cat, name, descr, price, dur, photo, hit, is_from, active, sort)
        VALUES (${id}, ${v.cat}, ${v.name}, ${v.desc}, ${v.price}, ${v.dur}, ${v.photo}, ${v.hit}, ${v.from}, ${v.active}, ${v.sort})`;
    }
    await audit(s.email, 'admin.service_save', { id, name: v.name, price: v.price }, ipOf(req));
    return json({ ok: true, id });
  }

  if (body.action === 'delete') {
    const id = body.id;
    if (!validId(id)) return fail('Неверная услуга');
    const [{ n }] = await sql`SELECT count(*)::int AS n FROM ch_bookings WHERE ${id} = ANY(services)`;
    if (n) await sql`UPDATE ch_services SET active = false WHERE id = ${id}`;
    else await sql`DELETE FROM ch_services WHERE id = ${id}`;
    await audit(s.email, n ? 'admin.service_hide' : 'admin.service_delete', { id }, ipOf(req));
    return json({ ok: true, hidden: Boolean(n) });
  }

  return fail('Неверный запрос');
});
