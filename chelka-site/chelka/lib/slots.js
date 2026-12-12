import { HOURS, TZ, DAYS_AHEAD } from './catalog';

export const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
export const toStr = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function allSlots() {
  const out = [];
  for (let m = HOURS.open * 60; m < HOURS.close * 60; m += 30) out.push(toStr(m));
  return out;
}

// Текущий день и минуты в часовом поясе салона
export function nowInTz(date = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date).map((x) => [x.type, x.value]),
  );
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export function nextDays(n = DAYS_AHEAD) {
  const { day } = nowInTz();
  const [y, m, d] = day.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));
}

const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function dayLabel(day) {
  const dt = new Date(`${day}T00:00:00Z`);
  return { wd: WD[dt.getUTCDay()], d: dt.getUTCDate(), m: MON[dt.getUTCMonth()] };
}

export function dayText(day) {
  const l = dayLabel(day);
  return `${l.wd}, ${l.d} ${l.m}`;
}
