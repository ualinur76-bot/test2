import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { sql } from '@/lib/db';
import { SERVICES, MASTERS, totals, masterById, serviceById, fmtPrice } from '@/lib/catalog';
import { nextDays, allSlots, dayText } from '@/lib/slots';
import { cleanName, normPhone, cleanText, fmtPhone } from '@/lib/validate';
import { pickMaster } from '@/lib/availability';
import { getSession } from '@/lib/session';
import { notifyAdmins, sendBookingToClient } from '@/lib/mail';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);

  // Ловушка для ботов: скрытое поле заполняют только они
  if (body.website) return json({ ok: true });

  const ids = Array.isArray(body.services) ? [...new Set(body.services.map(String))].slice(0, 4) : [];
  if (!ids.length || !ids.every((id) => SERVICES.some((s) => s.id === id))) return fail('Выберите услугу');
  const masterReq = String(body.master || 'any');
  if (masterReq !== 'any' && !MASTERS.some((m) => m.id === masterReq)) return fail('Выберите мастера');
  const day = String(body.day || '');
  const slot = String(body.slot || '');
  if (!nextDays().includes(day) || !allSlots().includes(slot)) return fail('Выберите дату и время');
  const name = cleanName(body.name);
  if (name.length < 2) return fail('Как к вам обращаться?');
  const phone = normPhone(body.phone);
  if (!phone) return fail('Проверьте номер телефона');
  if (body.consent !== true) return fail('Нужно согласие на обработку данных');
  const comment = cleanText(body.comment, 300) || null;

  await rateLimit(`book:ip:${ip}`, 5, 600);
  await rateLimit(`book:phone:${phone}`, 3, 3600);

  const { price, dur } = totals(ids);
  const masterId = await pickMaster(day, slot, masterReq, ids, dur);
  if (!masterId) return fail('Это время уже заняли. Выберите другое', 409);

  const session = await getSession();
  const userId = session?.user.id ?? null;

  let row;
  try {
    const rows = await sql`
      INSERT INTO ch_bookings (user_id, name, phone, services, total, duration, master_id, day, slot, comment, ip)
      VALUES (${userId}, ${name}, ${phone}, ${ids}, ${price}, ${dur}, ${masterId}, ${day}, ${slot}, ${comment}, ${ip})
      RETURNING id`;
    row = rows[0];
  } catch (e) {
    if (e.code === '23505') return fail('Это время уже заняли. Выберите другое', 409);
    throw e;
  }

  if (userId) await sql`UPDATE ch_users SET phone = ${phone}, name = COALESCE(name, ${name}) WHERE id = ${userId}`;
  await audit(session?.user.email || phone, 'booking.create', { id: Number(row.id) }, ip);

  const info = {
    dayText: dayText(day),
    slot,
    master: masterById(masterId).name,
    services: ids.map((id) => serviceById(id).name).join(', '),
    total: fmtPrice(price).replace(/ /g, ' '),
    name,
    phone: fmtPhone(phone),
  };
  const mails = [notifyAdmins(info)];
  if (session) mails.push(sendBookingToClient(session.user.email, info));
  await Promise.allSettled(mails);

  return json({ ok: true, id: Number(row.id), day, slot, master: info.master, dayText: info.dayText, loggedIn: Boolean(session) });
});
