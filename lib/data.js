import 'server-only';
import { sql, hasDb } from './db';
import { SERVICES, MASTERS } from './catalog';

const toService = (r) => ({
  id: r.id, cat: r.cat, name: r.name, desc: r.descr, price: Number(r.price), dur: Number(r.dur),
  photo: r.photo || '', hit: r.hit, from: r.is_from, active: r.active, sort: Number(r.sort),
});

const toBarber = (r) => ({
  id: r.id, name: r.name, gen: r.gen || r.name, role: r.role, exp: r.exp, note: r.note, phone: r.phone || '',
  photo: r.photo || '', cats: r.cats || [], days: (r.days || []).map(Number), active: r.active, sort: Number(r.sort),
});

// Услуги и мастера из базы. Если база недоступна, сайт показывает начальный каталог
export async function getServices({ all = false } = {}) {
  if (!hasDb()) return SERVICES.map((s) => ({ ...s, active: true }));
  try {
    const rows = all
      ? await sql`SELECT * FROM ch_services ORDER BY sort, name`
      : await sql`SELECT * FROM ch_services WHERE active ORDER BY sort, name`;
    return rows.map(toService);
  } catch (e) {
    console.error('services', e.message);
    return SERVICES.map((s) => ({ ...s, active: true }));
  }
}

export async function getBarbers({ all = false } = {}) {
  if (!hasDb()) return MASTERS.map((m) => ({ ...m, active: true }));
  try {
    const rows = all
      ? await sql`SELECT * FROM ch_barbers ORDER BY sort, name`
      : await sql`SELECT * FROM ch_barbers WHERE active ORDER BY sort, name`;
    return rows.map(toBarber);
  } catch (e) {
    console.error('barbers', e.message);
    return MASTERS.map((m) => ({ ...m, active: true }));
  }
}

// Только то, что можно показать в браузере: без телефона мастера
export const publicBarber = ({ phone, ...b }) => b;
