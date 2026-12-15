import { handler, readJson, rateLimit, ipOf, json, fail, audit } from '@/lib/http';
import { sql } from '@/lib/db';
import { totals, masterById, serviceById } from '@/lib/catalog';
import { getServices, getBarbers } from '@/lib/data';
import { nextDays, allSlots, dayText, toMin, nowInTz } from '@/lib/slots';
import { cleanName, normPhone, cleanText, fmtPhone, maskedPhone } from '@/lib/validate';
import { pickMaster } from '@/lib/availability';
import { getSession } from '@/lib/session';
import { newClaim } from '@/lib/claim';
import { notifyAdmins, sendBookingToClient } from '@/lib/mail';
import { notifyTelegram } from '@/lib/telegram';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  const body = await readJson(req);
  const ip = ipOf(req);

  // Ловушка для ботов: скрытое поле заполняют только они
  if (body.website) return json({ ok: true });

  const [services, barbers] = await Promise.all([getServices(), getBarbers()]);
  const ctx = { services, barbers };

  // Принимаем только известные поля. Цену, длительность и статус считает сервер
  // В одной записи ровно одна услуга
  const ids = Array.isArray(body.services) ? [...new Set(body.services.map(String))] : [];
  if (ids.length !== 1 || !serviceById(ids[0], services)) return fail('Выберите одну услугу');
  const masterReq = String(body.master || 'any');
  if (masterReq !== 'any' && !masterById(masterReq, barbers)) return fail('Выберите мастера');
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
  await rateLimit(`book:ipday:${ip}`, 10, 86400);
  await rateLimit(`book:phone:${phone}`, 3, 3600);

  const { price, dur } = totals(ids, services);
  if (price <= 0 || dur <= 0) return fail('Выберите услугу');
  const masterId = await pickMaster(day, slot, masterReq, ids, dur, ctx);
  if (!masterId) return fail('Это время уже заняли. Выберите другое', 409);

  const session = await getSession();
  const userId = session?.user.id ?? null;

  // Не больше 2 активных записей на человека (по телефону и аккаунту) и 4 с одного интернет-адреса
  const today = nowInTz().day;
  const [lim] = await sql`
    SELECT
      count(*) FILTER (WHERE phone = ${phone} OR (${userId}::bigint IS NOT NULL AND user_id = ${userId}::bigint))::int AS mine,
      count(*) FILTER (WHERE ip = ${ip})::int AS from_ip
    FROM ch_bookings
    WHERE status IN ('new', 'confirmed') AND day >= ${today}::date`;
  if (lim.mine >= 2) return fail('У вас уже 2 активные записи. Чтобы записаться ещё, отмените одну или дождитесь визита', 429);
  if (lim.from_ip >= 4) return fail('С этого устройства уже много записей. Позвоните нам, и мы запишем вас', 429);
  const claimHash = userId ? null : await newClaim();
  const start = toMin(slot);

  let row;
  try {
    [row] = await sql`
      INSERT INTO ch_bookings (user_id, name, phone, services, total, duration, master_id, day, slot, start_min, end_min, comment, ip, claim_hash)
      VALUES (${userId}, ${name}, ${phone}, ${ids}, ${price}, ${dur}, ${masterId}, ${day}, ${slot}, ${start}, ${start + dur}, ${comment}, ${ip}, ${claimHash})
      RETURNING id`;
  } catch (e) {
    // 23505 и 23P01: база сама не дала записать два человека на одно время
    if (e.code === '23505' || e.code === '23P01') return fail('Это время уже заняли. Выберите другое', 409);
    throw e;
  }

  if (userId) await sql`UPDATE ch_users SET phone = COALESCE(phone, ${phone}), name = COALESCE(name, ${name}) WHERE id = ${userId}`;
  await audit(session?.user.email || `гость ${maskedPhone(phone)}`, 'booking.create', { id: Number(row.id) }, ip);

  const info = {
    dayText: dayText(day),
    slot,
    master: masterById(masterId, barbers).name,
    services: ids.map((id) => serviceById(id, services).name).join(', '),
    total: fmtPrice(price).replace(/ /g, ' '),
    name,
    phone: fmtPhone(phone),
  };
  const jobs = [notifyAdmins(info), notifyTelegram(`Новая запись: ${info.dayText}, ${info.slot}\n${info.master} · ${info.services}\n${info.name}, ${info.phone}`)];
  if (session) jobs.push(sendBookingToClient(session.user.email, info));
  await Promise.allSettled(jobs);

  return json({ ok: true, id: Number(row.id), day, slot, master: info.master, dayText: info.dayText, loggedIn: Boolean(session) });
});
