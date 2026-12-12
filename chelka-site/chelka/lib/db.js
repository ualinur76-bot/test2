import 'server-only';
import { neon } from '@neondatabase/serverless';

let client;

// Все запросы идут через параметры шаблона: значения не склеиваются с SQL, инъекции исключены
export function sql(strings, ...values) {
  if (!client) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL не задан');
    client = neon(process.env.DATABASE_URL);
  }
  return client(strings, ...values);
}

export const hasDb = () => Boolean(process.env.DATABASE_URL);
