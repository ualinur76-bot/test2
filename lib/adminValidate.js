import { CATEGORIES } from './catalog';
import { cleanText, cleanName, normPhone } from './validate';

// Проверка всего, что админ сохраняет. Лишние поля отбрасываются (защита от mass assignment)
const okPhoto = (p) => !p || /^photo-[\w-]{5,80}$/.test(p) || /^\/api\/img\/[a-f0-9]{24}$/.test(p);
const catIds = CATEGORIES.map((c) => c.id);

export function parseBarber(x) {
  if (!x || typeof x !== 'object') return { error: 'Нет данных' };
  const name = cleanName(x.name);
  if (name.length < 2) return { error: 'Введите имя сотрудника' };
  const photo = typeof x.photo === 'string' ? x.photo.trim() : '';
  if (!okPhoto(photo)) return { error: 'Неверное фото' };
  const cats = Array.isArray(x.cats) ? [...new Set(x.cats.filter((c) => catIds.includes(c)))] : [];
  const days = Array.isArray(x.days) ? [...new Set(x.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
  const phone = x.phone ? normPhone(String(x.phone)) : null;
  if (x.phone && !phone) return { error: 'Проверьте телефон сотрудника' };
  return {
    value: {
      name,
      gen: cleanName(x.gen) || name,
      role: cleanText(x.role, 40) || 'Барбер',
      exp: cleanText(x.exp, 60),
      note: cleanText(x.note, 200),
      phone,
      photo: photo || null,
      cats,
      days,
      active: x.active !== false,
      sort: Math.max(0, Math.min(999, Number.parseInt(x.sort, 10) || 0)),
    },
  };
}

export function parseService(x) {
  if (!x || typeof x !== 'object') return { error: 'Нет данных' };
  const name = cleanText(x.name, 60);
  if (name.length < 2) return { error: 'Введите название услуги' };
  if (!catIds.includes(x.cat)) return { error: 'Выберите категорию' };
  const price = Number(x.price);
  if (!Number.isInteger(price) || price < 100 || price > 1000000) return { error: 'Цена от 100 до 1 000 000 ₸, целым числом' };
  const dur = Number(x.dur);
  if (!Number.isInteger(dur) || dur < 30 || dur > 300 || dur % 30) return { error: 'Длительность: 30, 60, 90 … 300 минут' };
  const photo = typeof x.photo === 'string' ? x.photo.trim() : '';
  if (!okPhoto(photo)) return { error: 'Неверное фото' };
  return {
    value: {
      cat: x.cat,
      name,
      desc: cleanText(x.desc, 160),
      price,
      dur,
      photo: photo || null,
      hit: x.hit === true,
      from: x.from === true,
      active: x.active !== false,
      sort: Math.max(0, Math.min(999, Number.parseInt(x.sort, 10) || 0)),
    },
  };
}

export const validId = (id) => typeof id === 'string' && /^[a-z0-9-]{2,40}$/.test(id);
