import 'server-only';
import { neon } from '@neondatabase/serverless';
import { SCHEMA, OPTIONAL } from './schema';
import { SERVICES, MASTERS } from './catalog';

let client;
let ready;

function getClient() {
  if (!client) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL не задан');
    client = neon(process.env.DATABASE_URL);
  }
  return client;
}

// Начальные услуги и мастера: только если таблицы пустые, удалённое в админке не вернётся
async function seed(c) {
  const [{ n: ns }] = await c.query('SELECT count(*)::int AS n FROM ch_services');
  if (!ns) {
    for (const [i, s] of SERVICES.entries()) {
      await c.query(
        'INSERT INTO ch_services (id, cat, name, descr, price, dur, photo, hit, is_from, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING',
        [s.id, s.cat, s.name, s.desc, s.price, s.dur, s.photo, Boolean(s.hit), Boolean(s.from), i],
      );
    }
  }
  const [{ n: nb }] = await c.query('SELECT count(*)::int AS n FROM ch_barbers');
  if (!nb) {
    for (const [i, m] of MASTERS.entries()) {
      await c.query(
        'INSERT INTO ch_barbers (id, name, gen, role, exp, note, photo, cats, days, sort) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING',
        [m.id, m.name, m.gen, m.role, m.exp, m.note, m.photo, m.cats, m.days, i],
      );
    }
  }
}

// Один раз на запуск сервера проверяем таблицы. CREATE ... IF NOT EXISTS ничего не ломает
function ensureSchema() {
  if (!ready) {
    const c = getClient();
    ready = (async () => {
      for (const stmt of SCHEMA.split(';').map((s) => s.trim()).filter(Boolean)) {
        await c.query(stmt);
      }
      for (const stmt of OPTIONAL) {
        try {
          await c.query(stmt);
        } catch (e) {
          console.warn('optional schema step skipped:', e.message);
        }
      }
      await seed(c);
      // Почта владельца не может быть обычным клиентским аккаунтом
      const owners = (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
      if (owners.length) await c.query('DELETE FROM ch_users WHERE lower(email) = ANY($1)', [owners]);
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

// Все запросы идут через параметры шаблона: значения не склеиваются с SQL, инъекции исключены
export async function sql(strings, ...values) {
  await ensureSchema();
  return getClient()(strings, ...values);
}

export const hasDb = () => Boolean(process.env.DATABASE_URL);

export async function dbStatus() {
  if (!hasDb()) return 'нет DATABASE_URL';
  try {
    await ensureSchema();
    await getClient()`SELECT 1`;
    return 'ok';
  } catch (e) {
    console.error('db', e);
    return 'ошибка подключения';
  }
}
