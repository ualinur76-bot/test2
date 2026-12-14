import { handler, json } from '@/lib/http';
import { guestPrefill } from '@/lib/claim';

export const runtime = 'nodejs';

// Имя из гостевой записи этого же устройства, чтобы не вводить его второй раз при регистрации
export const GET = handler(async () => {
  const g = await guestPrefill();
  return json({ ok: true, name: g?.name || '' });
});
