import 'server-only';
import { sql } from './db';
import { HOURS, masterCan } from './catalog';
import { allSlots, toMin, nowInTz } from './slots';

const weekday = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();

async function busyMap(day, excludeId) {
  const rows = await sql`
    SELECT id, master_id, start_min, end_min FROM ch_bookings
    WHERE day = ${day} AND status IN ('new', 'confirmed')`;
  const busy = {};
  for (const r of rows) {
    if (excludeId && Number(r.id) === Number(excludeId)) continue;
    const set = (busy[r.master_id] ||= new Set());
    for (let t = r.start_min; t < r.end_min; t += 30) set.add(t);
  }
  return busy;
}

// Мастера, которые делают все выбранные услуги и работают в этот день
function candidates(masterId, serviceIds, ctx, day) {
  const wd = weekday(day);
  const list = ctx.barbers.filter((m) => m.active !== false && m.days.includes(wd) && masterCan(m, serviceIds, ctx.services));
  return masterId === 'any' ? list : list.filter((m) => m.id === masterId);
}

function freeMaster(list, busy, start, dur) {
  return list.find((m) => {
    for (let t = start; t < start + dur; t += 30) if (busy[m.id]?.has(t)) return false;
    return true;
  });
}

export async function availableSlots(day, masterId, serviceIds, dur, ctx, excludeId = null) {
  const list = candidates(masterId, serviceIds, ctx, day);
  if (!list.length) return [];
  const busy = await busyMap(day, excludeId);
  const now = nowInTz();
  const minStart = day === now.day ? now.minutes + 30 : -1;
  return allSlots().filter((s) => {
    const start = toMin(s);
    return start >= minStart && start + dur <= HOURS.close * 60 && freeMaster(list, busy, start, dur);
  });
}

// Возвращает id свободного мастера или null
export async function pickMaster(day, slot, masterId, serviceIds, dur, ctx, excludeId = null) {
  const list = candidates(masterId, serviceIds, ctx, day);
  if (!list.length) return null;
  const start = toMin(slot);
  const now = nowInTz();
  if (day === now.day && start < now.minutes + 30) return null;
  if (start + dur > HOURS.close * 60) return null;
  const busy = await busyMap(day, excludeId);
  return freeMaster(list, busy, start, dur)?.id || null;
}
