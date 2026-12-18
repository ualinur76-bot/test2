// Проверка всего, что приходит от пользователя. Используется и в браузере, и на сервере.

export function normEmail(v) {
  if (typeof v !== 'string') return null;
  const e = v.trim().toLowerCase();
  if (e.length < 6 || e.length > 254) return null;
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e)) return null;
  return e;
}

export function cleanName(v) {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[\u0000-\u001f\u007f<>"'`\\{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export function cleanText(v, max = 300) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, '').trim().slice(0, max);
}

// Казахстан и Россия: +7 и 10 цифр
export function normPhone(v) {
  if (typeof v !== 'string') return null;
  let d = v.replace(/\D/g, '');
  if (d.length === 11 && (d[0] === '8' || d[0] === '7')) d = d.slice(1);
  if (d.length !== 10) return null;
  return `+7${d}`;
}

export function fmtPhone(p) {
  const d = (p || '').replace(/\D/g, '').slice(-10);
  if (d.length !== 10) return p || '';
  return `+7 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 8)}-${d.slice(8)}`;
}

// Маска ввода телефона
export function maskPhone(raw) {
  let d = raw.replace(/\D/g, '');
  if (d[0] === '8' || d[0] === '7') d = d.slice(1);
  d = d.slice(0, 10);
  let out = '+7';
  if (d.length) out += ` (${d.slice(0, 3)}`;
  if (d.length >= 3) out += ')';
  if (d.length > 3) out += ` ${d.slice(3, 6)}`;
  if (d.length > 6) out += `-${d.slice(6, 8)}`;
  if (d.length > 8) out += `-${d.slice(8, 10)}`;
  return out;
}

// Телефон для тех, кому его видеть нельзя: +7 (701) ***-**-67
export function maskedPhone(p) {
  const d = (p || '').replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `+7 (${d.slice(0, 3)}) ***-**-${d.slice(8)}` : '***';
}

export const isCode = (v) => typeof v === 'string' && /^\d{6}$/.test(v);

// Правила пароля: от 8 символов, буквы и цифры, не совпадает с почтой
export function passwordProblem(pass, email = '') {
  if (typeof pass !== 'string' || pass.length < 8) return 'Пароль должен быть не короче 8 символов';
  if (pass.length > 128) return 'Пароль слишком длинный';
  if (!/\p{L}/u.test(pass) || !/\d/.test(pass)) return 'В пароле нужны буквы и цифры';
  if (email && pass.toLowerCase().includes(email.split('@')[0].toLowerCase())) return 'Пароль не должен повторять почту';
  if (/^(.)\1+$/.test(pass) || /^(12345678|password|qwerty123|11111111)/i.test(pass)) return 'Слишком простой пароль';
  return null;
}
