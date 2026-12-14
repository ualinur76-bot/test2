import 'server-only';
import nodemailer from 'nodemailer';
import { SALON } from './catalog';
import { adminEmails } from './session';
import { HttpError } from './http';

let transport;
function getTransport() {
  if (!transport) {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) throw new Error('GMAIL_USER или GMAIL_APP_PASSWORD не заданы');
    transport = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.GMAIL_USER.trim(), pass: process.env.GMAIL_APP_PASSWORD.replace(/\s/g, '') },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  return transport;
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const wrap = (title, body) => `
<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#202125">
  <div style="font-size:20px;font-weight:700;margin-bottom:16px">${esc(SALON.name)}</div>
  <div style="font-size:18px;font-weight:700;margin-bottom:12px">${esc(title)}</div>
  ${body}
  <div style="margin-top:24px;font-size:12px;color:#8a8d99">${esc(SALON.city)}, ${esc(SALON.address)} · ${esc(SALON.phone)}</div>
</div>`;

// Понятная причина, если Gmail не отправил письмо
function mailError(e) {
  console.error('mail', e?.code, e?.responseCode, e?.message);
  if (e?.code === 'EAUTH' || e?.responseCode === 535) {
    transport = null;
    return new HttpError('Gmail не принял пароль приложения. Проверьте GMAIL_USER и GMAIL_APP_PASSWORD в Vercel', 502);
  }
  if (['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'EDNS'].includes(e?.code)) return new HttpError('Почтовый сервер не отвечает. Попробуйте через минуту', 502);
  if (/GMAIL_USER/.test(e?.message || '')) return new HttpError('Почта для отправки кодов не настроена в Vercel', 502);
  return new HttpError('Не удалось отправить письмо. Попробуйте ещё раз', 502);
}

export async function smtpStatus() {
  try {
    await getTransport().verify();
    return 'ok';
  } catch (e) {
    return mailError(e).message;
  }
}

async function send(to, subject, html, text) {
  try {
    await getTransport().sendMail({ from: `"${SALON.name}" <${process.env.GMAIL_USER.trim()}>`, to, subject, html, text });
  } catch (e) {
    throw mailError(e);
  }
}

export async function sendCode(to, code, purpose) {
  const admin = purpose === 'admin';
  const title = admin ? 'Код для входа в админ-панель' : purpose === 'reset' ? 'Код для смены пароля' : purpose === 'login' ? 'Код для входа на сайт' : 'Код для регистрации';
  const body = `
    <div style="font-size:34px;letter-spacing:8px;font-weight:700;background:#f1f9fd;border-radius:12px;padding:16px;text-align:center">${esc(code)}</div>
    <p style="font-size:14px;color:#55596a">Код действует 10 минут. Никому его не сообщайте. Если вы его не запрашивали, просто удалите письмо${admin || purpose === 'reset' ? '. Если это были не вы, смените пароль' : ''}</p>`;
  await send(to, `${code} - ${title}`, wrap(title, body), `${title}: ${code}. Действует 10 минут`);
}

export async function sendBookingToClient(to, b) {
  const body = `<p style="font-size:15px;line-height:1.5">${esc(b.dayText)}, ${esc(b.slot)}<br>Мастер: ${esc(b.master)}<br>${esc(b.services)}<br>Итого: ${esc(b.total)}</p>
  <p style="font-size:14px;color:#55596a">Подтвердим запись в течение 10 минут. Отменить можно в личном кабинете</p>`;
  await send(to, `Вы записаны: ${b.dayText}, ${b.slot}`, wrap('Запись создана', body), `Вы записаны: ${b.dayText}, ${b.slot}`);
}

export async function notifyAdmins(b) {
  const list = adminEmails();
  if (!list.length) return;
  const body = `<p style="font-size:15px;line-height:1.5">${esc(b.dayText)}, ${esc(b.slot)} · ${esc(b.master)}<br>${esc(b.services)} · ${esc(b.total)}<br>${esc(b.name)}, ${esc(b.phone)}</p>`;
  await send(list.join(','), `Новая запись: ${b.dayText}, ${b.slot}`, wrap('Новая запись', body), `Новая запись: ${b.dayText}, ${b.slot}, ${b.name} ${b.phone}`);
}
