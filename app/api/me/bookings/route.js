import { handler, readJson, json, fail, audit, ipOf, rateLimit } from '@/lib/http';
import { sql } from '@/lib/db';
import { getSession } from '@/lib/session';
import { getServices, getBarbers } from '@/lib/data';
import { pickMaster } from '@/lib/availability';
import { nowInTz, nextDays, allSlots, toMin, dayText } from '@/lib/slots';
import { masterById } from '@/lib/catalog';
import { notifyTelegram } from '@/lib/telegram';

export const runtime = 'nodejs';

// Отмена и перенос своей записи. Владелец проверяется в каждом запросе к базе (защита от IDOR)
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const s = await getSession();
  if (!s) return fail('Войдите в аккаунт', 401);
  await rateLimit(`me:bookings:${s.user.id}`, 20, 600);

  const id = Number(body.id);
  if (!Number.isSafeInteger(id) || id <= 0) return fail('Неверная запись');
  const today = nowInTz().day;

  const [b] = await sql`
    SELECT id, services, duration, master_id, day::text AS day, slot FROM ch_bookings
    WHERE id = ${id} AND user_id = ${s.user.id} AND status IN ('new', 'confirmed') AND day >= ${today}::date`;
  if (!b) return fail('Эту запись нельзя изменить');

  if (body.action === 'cancel') {
    await sql`UPDATE ch_bookings SET status = 'cancelled' WHERE id = ${id} AND user_id = ${s.user.id}`;
    await audit(s.user.email, 'booking.cancel_by_client', { id }, ipOf(req));
    await notifyTelegram(`Клиент отменил запись: ${dayText(b.day)}, ${b.slot}`);
    return json({ ok: true });
  }

  if (body.action === 'move') {
    const day = String(body.day || '');
    const slot = String(body.slot || '');
    if (!nextDays().includes(day) || !allSlots().includes(slot)) return fail('Выберите дату и время');
    const [services, barbers] = await Promise.all([getServices({ all: true }), getBarbers()]);
    // Тот же мастер; если он больше не работает, подберём свободного
    const want = masterById(b.master_id, barbers) ? b.master_id : 'any';
    const masterId = await pickMaster(day, slot, want, b.services, b.duration, { services, barbers }, id);
    if (!masterId) return fail('Это время занято. Выберите другое', 409);
    const start = toMin(slot);
    try {
      await sql`
        UPDATE ch_bookings SET day = ${day}, slot = ${slot}, start_min = ${start}, end_min = ${start + b.duration},
          master_id = ${masterId}, status = 'new', moved_at = now()
        WHERE id = ${id} AND user_id = ${s.user.id}`;
    } catch (e) {
      if (e.code === '23505' || e.code === '23P01') return fail('Это время занято. Выберите другое', 409);
      throw e;
    }
    await audit(s.user.email, 'booking.move_by_client', { id, day, slot }, ipOf(req));
    await notifyTelegram(`Клиент перенёс запись: ${dayText(b.day)}, ${b.slot} → ${dayText(day)}, ${slot}`);
    return json({ ok: true });
  }

  return fail('Неверный запрос');
});
