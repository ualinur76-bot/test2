import 'server-only';
import { sql } from './db';
import { MASTERS, HOURS, masterCan } from './catalog';
import { allSlots, toMin, nowInTz } from './slots';

async function busyMap(day) {
  const rows = await sql`
    SELECT master_id, slot, duration FROM ch_bookings
    WHERE day = ${day} AND status IN ('new', 'confirmed')`;
  const busy = {};
  for (const r of rows) {
    const set = (busy[r.master_id] ||= new Set());
    for (let t = toMin(r.slot); t < toMin(r.slot) + r.duration; t += 30) set.add(t);
  }
  return busy;
}

function candidates(masterId, serviceIds) {
  if (masterId === 'any') return MASTERS.filter((m) => masterCan(m, serviceIds));
  const m = MASTERS.find((x) => x.id === masterId);
  return m && masterCan(m, serviceIds) ? [m] : [];
}

function freeMaster(list, busy, start, dur) {
  return list.find((m) => {
    for (let t = start; t < start + dur; t += 30) if (busy[m.id]?.has(t)) return false;
    return true;
  });
}

export async function availableSlots(day, masterId, serviceIds, dur) {
  const list = candidates(masterId, serviceIds);
  if (!list.length) return [];
  const busy = await busyMap(day);
  const now = nowInTz();
  const minStart = day === now.day ? now.minutes + 30 : -1;
  return allSlots().filter((s) => {
    const start = toMin(s);
    return start >= minStart && start + dur <= HOURS.close * 60 && freeMaster(list, busy, start, dur);
  });
}

// Возвращает id свободного мастера или null
export async function pickMaster(day, slot, masterId, serviceIds, dur) {
  const free = await availableSlots(day, masterId, serviceIds, dur);
  if (!free.includes(slot)) return null;
  const busy = await busyMap(day);
  return freeMaster(candidates(masterId, serviceIds), busy, toMin(slot), dur)?.id || null;
}
