import { handler, rateLimit, ipOf, json, fail } from '@/lib/http';
import { availableSlots } from '@/lib/availability';
import { totals, serviceById, masterById } from '@/lib/catalog';
import { getServices, getBarbers } from '@/lib/data';
import { nextDays } from '@/lib/slots';
import { getSession } from '@/lib/session';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

export const GET = handler(async (req) => {
  await rateLimit(`slots:ip:${ipOf(req)}`, 120, 60);
  const p = new URL(req.url).searchParams;
  const day = p.get('day') || '';
  const master = p.get('master') || 'any';
  const ids = [...new Set((p.get('services') || '').split(',').filter(Boolean))].slice(0, 4);
  const [services, barbers] = await Promise.all([getServices(), getBarbers()]);

  if (!nextDays().includes(day)) return fail('Неверная дата');
  if (master !== 'any' && !masterById(master, barbers)) return fail('Неверный мастер');
  if (!ids.length || !ids.every((id) => serviceById(id, services))) return fail('Выберите услугу');

  // При переносе своей записи её собственное время не считается занятым
  let exclude = null;
  const move = Number(p.get('exclude'));
  if (Number.isSafeInteger(move) && move > 0) {
    const s = await getSession();
    if (s) {
      const [own] = await sql`SELECT id FROM ch_bookings WHERE id = ${move} AND user_id = ${s.user.id}`;
      if (own) exclude = move;
    }
  }

  const slots = await availableSlots(day, master, ids, totals(ids, services).dur, { services, barbers }, exclude);
  return json({ ok: true, slots });
});
