// Ключи Google из Vercel. Убираем случайные пробелы, переносы строк и кавычки вокруг значения
const clean = (v) => (v || '').trim().replace(/^["']+|["']+$/g, '').trim();

export function googleCreds() {
  return { id: clean(process.env.GOOGLE_CLIENT_ID), secret: clean(process.env.GOOGLE_CLIENT_SECRET) };
}

// Описание ключей без раскрытия самого секрета: для страницы проверки
export function googleCheck() {
  const rawSecret = process.env.GOOGLE_CLIENT_SECRET || '';
  const { id, secret } = googleCreds();
  return {
    GOOGLE_CLIENT_ID: id || 'НЕТ',
    GOOGLE_CLIENT_SECRET: !secret
      ? 'НЕТ'
      : `${secret.startsWith('GOCSPX-') ? 'начинается с GOCSPX-' : 'НЕ начинается с GOCSPX-'}, длина ${secret.length}${rawSecret !== secret ? ', были лишние пробелы или кавычки (сайт их убрал)' : ''}`,
  };
}
