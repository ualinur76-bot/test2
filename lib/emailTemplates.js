// Шаблоны писем. Вёрстка таблицами и встроенными стилями: так письма одинаково выглядят в Gmail, Outlook и на телефоне.
// Всё, что приходит от пользователей (имена, услуги), экранируется
import { SALON } from './catalog';

const ACCENT = '#009de0';
const INK = '#202125';
const MUTED = '#6a6e7c';

const PHOTOS = {
  code: 'photo-1536520002442-39764a41e987',
  admin: 'photo-1585747860715-2ba37e788b70',
  booking: 'photo-1647140655214-e4a2d914971f',
  owner: 'photo-1503951914875-452162b0f3f1',
};
const img = (key) => `https://images.unsplash.com/${PHOTOS[key]}?auto=format&fit=crop&w=1120&h=520&q=75`;

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const site = () => (process.env.SITE_URL || '').replace(/\/$/, '');

function button(text, href) {
  if (!href) return '';
  return `
  <tr><td style="padding:8px 40px 8px">
    <a href="${esc(href)}" style="display:inline-block;background:${ACCENT};color:#ffffff;font-weight:700;font-size:16px;text-decoration:none;padding:14px 28px;border-radius:999px">${esc(text)}</a>
  </td></tr>`;
}

// Общий каркас письма: шапка с логотипом, фото, заголовок, содержимое, подвал
function layout({ preheader, photo, title, lead, content, cta, note }) {
  return `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f2f4f7;font-family:Arial,Helvetica,sans-serif;color:${INK}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f7">
<tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden">
    <tr><td style="padding:22px 40px;border-bottom:1px solid #eceef2">
      <span style="display:inline-block;width:30px;height:30px;line-height:30px;text-align:center;background:${ACCENT};color:#fff;border-radius:9px;font-size:17px;vertical-align:middle">&#9986;</span>
      <span style="font-size:22px;font-weight:800;color:${ACCENT};vertical-align:middle;padding-left:8px">${esc(SALON.name)}</span>
    </td></tr>
    <tr><td><img src="${img(photo)}" width="560" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>
    <tr><td style="padding:32px 40px 8px">
      <div style="font-size:26px;line-height:1.2;font-weight:800;text-transform:uppercase;letter-spacing:.02em">${esc(title)}</div>
      ${lead ? `<div style="font-size:16px;line-height:1.55;color:${MUTED};padding-top:12px">${esc(lead)}</div>` : ''}
    </td></tr>
    ${content}
    ${cta || ''}
    ${note ? `<tr><td style="padding:8px 40px 28px;font-size:13px;line-height:1.6;color:${MUTED}">${note}</td></tr>` : '<tr><td style="height:20px"></td></tr>'}
    <tr><td style="background:#f7f8fa;padding:22px 40px;font-size:13px;line-height:1.7;color:${MUTED}">
      <b style="color:${INK}">${esc(SALON.name)}</b> · ${esc(SALON.city)}, ${esc(SALON.address)}<br>
      ${esc(SALON.hours)} · ${esc(SALON.phone)}
    </td></tr>
  </table>
  <div style="font-size:12px;color:#9a9ea9;padding-top:14px">Письмо отправлено автоматически, отвечать на него не нужно</div>
</td></tr>
</table>
</body></html>`;
}

const TITLES = {
  login: ['Код для входа', 'Введите его на сайте, чтобы войти в личный кабинет'],
  register: ['Код для регистрации', 'Введите его на сайте, чтобы подтвердить почту и создать аккаунт'],
  reset: ['Код для смены пароля', 'Введите его на сайте, потом придумайте новый пароль'],
  admin: ['Вход в админ-панель', 'Введите код на странице входа. Доступ откроется на 12 часов'],
};

export function codeEmail(code, purpose) {
  const [title, lead] = TITLES[purpose] || TITLES.login;
  const digits = String(code).split('').map((d) => `<td style="font-size:38px;font-weight:800;color:${INK};padding:0 7px">${esc(d)}</td>`).join('');
  const content = `
  <tr><td style="padding:20px 40px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e2f5fd;border-radius:16px">
      <tr><td align="center" style="padding:20px 10px 6px;font-size:12px;font-weight:700;letter-spacing:.18em;color:#0a5a78">ВАШ КОД</td></tr>
      <tr><td align="center" style="padding:0 10px 22px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${digits}</tr></table></td></tr>
    </table>
  </td></tr>`;
  const warn = purpose === 'admin' || purpose === 'reset'
    ? 'Если это были не вы, смените пароль и сообщите владельцу салона.'
    : 'Если вы не запрашивали код, просто удалите письмо.';
  return {
    subject: `${code} - ${title.toLowerCase()} | ${SALON.name}`,
    html: layout({
      preheader: `Ваш код: ${code}. Действует 10 минут`,
      photo: purpose === 'admin' ? 'admin' : 'code',
      title,
      lead,
      content,
      note: `Код действует <b>10 минут</b>. Никому его не сообщайте: сотрудники салона его не спрашивают. ${warn}`,
    }),
    text: `${title}: ${code}\nКод действует 10 минут. Никому его не сообщайте.\n${SALON.name}, ${SALON.address}, ${SALON.phone}`,
  };
}

function details(rows) {
  const tr = rows
    .filter(([, v]) => v)
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #eceef2;font-size:14px;color:${MUTED};width:42%">${esc(k)}</td>
        <td style="padding:12px 0;border-bottom:1px solid #eceef2;font-size:15px;font-weight:700;color:${INK}">${esc(v)}</td>
      </tr>`,
    )
    .join('');
  return `<tr><td style="padding:16px 40px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${tr}</table></td></tr>`;
}

export function bookingClientEmail(b) {
  const when = `${b.dayText}, ${b.slot}`;
  const base = site();
  return {
    subject: `Вы записаны: ${when} | ${SALON.name}`,
    html: layout({
      preheader: `${when}, мастер ${b.master}`,
      photo: 'booking',
      title: 'Вы записаны',
      lead: 'Мастер подтвердит запись в течение 10 минут. Оплата в салоне после стрижки',
      content: details([
        ['Когда', when],
        ['Мастер', b.master],
        ['Услуга', b.services],
        ['Стоимость', b.total],
        ['Адрес', `${SALON.city}, ${SALON.address}`],
      ]),
      cta: base ? button('Мои записи', `${base}/account`) : '',
      note: 'Перенести или отменить запись можно в личном кабинете или по телефону салона. Если опаздываете больше чем на 15 минут, напишите нам.',
    }),
    text: `Вы записаны: ${when}\nМастер: ${b.master}\nУслуга: ${b.services}\nАдрес: ${SALON.city}, ${SALON.address}\nТелефон салона: ${SALON.phone}`,
  };
}

export function bookingOwnerEmail(b) {
  const when = `${b.dayText}, ${b.slot}`;
  return {
    subject: `Новая запись: ${when}`,
    html: layout({
      preheader: `${b.name}, ${b.services}`,
      photo: 'owner',
      title: 'Новая запись',
      lead: 'Подтвердите её в админ-панели или позвоните клиенту',
      content: details([
        ['Когда', when],
        ['Мастер', b.master],
        ['Услуга', b.services],
        ['Клиент', b.name],
        ['Телефон', b.phone],
      ]),
    }),
    text: `Новая запись: ${when}\n${b.master} · ${b.services}\n${b.name}, ${b.phone}`,
  };
}
