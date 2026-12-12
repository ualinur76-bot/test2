import { handler, rateLimit, ipOf, json, fail } from '@/lib/http';
import { availableSlots } from '@/lib/availability';
import { SERVICES, MASTERS, totals } from '@/lib/catalog';
import { nextDays } from '@/lib/slots';

export const runtime = 'nodejs';

export const GET = handler(async (req) => {
  await rateLimit(`slots:ip:${ipOf(req)}`, 120, 60);
  const p = new URL(req.url).searchParams;
  const day = p.get('day') || '';
  const master = p.get('master') || 'any';
  const ids = [...new Set((p.get('services') || '').split(',').filter(Boolean))].slice(0, 4);

  if (!nextDays().includes(day)) return fail('Неверная дата');
  if (master !== 'any' && !MASTERS.some((m) => m.id === master)) return fail('Неверный мастер');
  if (!ids.length || !ids.every((id) => SERVICES.some((s) => s.id === id))) return fail('Выберите услугу');

  const slots = await availableSlots(day, master, ids, totals(ids).dur);
  return json({ ok: true, slots });
});
