import 'server-only';
import { neon } from '@neondatabase/serverless';
import { SCHEMA } from './schema';

let client;
let ready;

function getClient() {
  if (!client) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL не задан');
    client = neon(process.env.DATABASE_URL);
  }
  return client;
}

// Один раз на запуск сервера проверяем, что таблицы есть. CREATE ... IF NOT EXISTS ничего не ломает
function ensureSchema() {
  if (!ready) {
    const c = getClient();
    ready = (async () => {
      for (const stmt of SCHEMA.split(';').map((s) => s.trim()).filter(Boolean)) {
        await c.query(stmt);
      }
      // Почта владельца не может быть обычным клиентским аккаунтом: такие аккаунты удаляем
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
