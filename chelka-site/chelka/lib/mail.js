import 'server-only';
import nodemailer from 'nodemailer';
import { SALON } from './catalog';
import { adminEmails } from './session';
import { HttpError } from './http';
import { codeEmail, bookingClientEmail, bookingOwnerEmail } from './emailTemplates';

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
  const m = codeEmail(code, purpose);
  await send(to, m.subject, m.html, m.text);
}

export async function sendBookingToClient(to, b) {
  const m = bookingClientEmail(b);
  await send(to, m.subject, m.html, m.text);
}

export async function notifyAdmins(b) {
  const list = adminEmails();
  if (!list.length) return;
  const m = bookingOwnerEmail(b);
  await send(list.join(','), m.subject, m.html, m.text);
}
