import { HOURS, TZ, DAYS_AHEAD, LEAD_MINUTES } from './catalog';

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

// Самое раннее время начала, которое можно занять в этот день (в минутах от полуночи)
export function earliestStart(day, now = nowInTz()) {
  return day === now.day ? now.minutes + LEAD_MINUTES : -1;
}

// Дни для записи: прошедшие не показываем. Если сегодня уже нельзя записаться, начинаем с завтра,
// а в конец добавляется новый день, чтобы дней всегда было 14
export function nextDays(n = DAYS_AHEAD, now = nowInTz()) {
  const [y, m, d] = now.day.split('-').map(Number);
  const lastStart = HOURS.close * 60 - 30;
  const shift = now.minutes + LEAD_MINUTES > lastStart ? 1 : 0;
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d + i + shift)).toISOString().slice(0, 10));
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
