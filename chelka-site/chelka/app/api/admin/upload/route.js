import crypto from 'node:crypto';
import { handler, readJson, json, fail, audit, ipOf, rateLimit } from '@/lib/http';
import { sql } from '@/lib/db';
import { getAdminSession } from '@/lib/admin';
import { can } from '@/lib/roles';

export const runtime = 'nodejs';

const MAX = 600 * 1024;

// Тип файла определяем по его первым байтам, а не по названию или заголовку от браузера
function sniff(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

export const POST = handler(async (req) => {
  const body = await readJson(req, 900_000);
  const s = await getAdminSession();
  if (!s || !(can(s, 'staff') || can(s, 'services'))) return fail('Not found', 404);
  await rateLimit(`upload:${s.email}`, 30, 3600);

  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ''));
  if (!m) return fail('Загрузите фото JPG, PNG или WebP');
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > MAX) return fail('Фото слишком большое: до 600 КБ');
  const mime = sniff(buf);
  if (!mime) return fail('Это не похоже на фото');

  const id = crypto.randomBytes(12).toString('hex');
  await sql`INSERT INTO ch_images (id, mime, data) VALUES (${id}, ${mime}, ${buf.toString('base64')})`;
  await audit(s.email, 'admin.upload', { id, bytes: buf.length }, ipOf(req));
  return json({ ok: true, url: `/api/img/${id}` });
});
