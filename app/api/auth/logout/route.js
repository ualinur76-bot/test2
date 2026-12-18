import { handler, readJson, json } from '@/lib/http';
import { destroySession } from '@/lib/session';

export const runtime = 'nodejs';

export const POST = handler(async (req) => {
  await readJson(req);
  await destroySession();
  return json({ ok: true });
});
