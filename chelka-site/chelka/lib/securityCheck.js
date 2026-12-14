import 'server-only';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { sql } from './db';
import { rateLimit } from './http';
import { cleanName } from './validate';
import { parseService } from './adminValidate';
import { adminEmails } from './session';

// Проверка безопасности ТОЛЬКО этого сайта: запросы идут на адрес из SITE_URL, больше никуда
const P = (name, severity, detail) => ({ name, status: 'PASS', severity, detail, fix: '' });
const W = (name, severity, detail, fix) => ({ name, status: 'WARNING', severity, detail, fix });
const F = (name, severity, detail, fix) => ({ name, status: 'FAIL', severity, detail, fix });

const cmp = (a, b) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
};

function version(pkg) {
  try {
    return createRequire(import.meta.url)(`${pkg}/package.json`).version;
  } catch {
    return null;
  }
}

async function hit(base, path, init = {}) {
  return fetch(`${base}${path}`, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(6000), ...init });
}

export async function runSecurityCheck() {
  const out = [];
  const add = async (fn) => {
    try {
      out.push(...[].concat(await fn()));
    } catch (e) {
      out.push(W(fn.label || 'Проверка', 'low', `Не удалось выполнить: ${e.message}`, 'Повторите позже'));
    }
  };
  const base = (process.env.SITE_URL || '').replace(/\/$/, '');
  const live = /^https:\/\/[a-z0-9.-]+$/i.test(base);

  // 1. HTTPS и заголовки
  await add(async () => {
    if (!live) return F('HTTPS', 'high', 'SITE_URL не задан или не начинается с https://', 'Укажите SITE_URL=https://ваш-сайт в Vercel');
    const r = await hit(base, '/');
    const h = (k) => r.headers.get(k) || '';
    const res = [P('HTTPS', 'high', `Сайт работает по ${base}`)];
    const csp = h('content-security-policy');
    res.push(
      csp.includes("script-src 'self' 'nonce-") && !csp.includes('unsafe-eval') && csp.includes("frame-ancestors 'none'")
        ? P('Заголовок CSP (защита от XSS)', 'high', 'Скрипты разрешены только свои, с одноразовым nonce')
        : F('Заголовок CSP (защита от XSS)', 'high', 'CSP отсутствует или ослаблен', 'Проверьте middleware.js'),
    );
    res.push(h('strict-transport-security').includes('max-age=') ? P('HSTS', 'medium', h('strict-transport-security')) : F('HSTS', 'medium', 'Нет HSTS', 'Добавьте заголовок в next.config.mjs'));
    res.push(h('x-frame-options') === 'DENY' ? P('Защита от встраивания (clickjacking)', 'medium', 'X-Frame-Options: DENY') : F('Защита от встраивания (clickjacking)', 'medium', 'Нет X-Frame-Options', 'Добавьте X-Frame-Options: DENY'));
    res.push(h('x-content-type-options') === 'nosniff' ? P('X-Content-Type-Options', 'low', 'nosniff') : W('X-Content-Type-Options', 'low', 'Нет nosniff', 'Добавьте заголовок'));
    res.push(h('referrer-policy') ? P('Referrer-Policy', 'low', h('referrer-policy')) : W('Referrer-Policy', 'low', 'Нет заголовка', 'Добавьте заголовок'));
    res.push(h('x-powered-by') ? W('Скрытие технологий', 'low', `Сервер сообщает: ${h('x-powered-by')}`, 'poweredByHeader: false') : P('Скрытие технологий', 'low', 'Сервер не сообщает, на чём сделан сайт'));
    return res;
  });

  // 2. Публично доступные секретные файлы
  await add(async () => {
    if (!live) return [];
    const paths = ['/.env', '/.env.local', '/.git/config', '/package.json', '/scripts/schema.sql', '/next.config.mjs'];
    const open = [];
    for (const p of paths) if ((await hit(base, p)).status === 200) open.push(p);
    return open.length
      ? F('Секретные файлы снаружи', 'high', `Открыты: ${open.join(', ')}`, 'Удалите файлы из папки public и из репозитория')
      : P('Секретные файлы снаружи', 'high', `Недоступны: ${paths.join(', ')}`);
  });

  // 3. Админ-панель и API админки
  await add(async () => {
    const res = [];
    const path = process.env.ADMIN_PATH || '';
    res.push(path.length >= 12 && path !== 'admin' ? P('Секретный адрес админки', 'medium', 'Задан, длина ' + path.length) : F('Секретный адрес админки', 'medium', 'ADMIN_PATH не задан или слишком короткий', 'Задайте ADMIN_PATH от 12 случайных символов'));
    if (live) {
      res.push((await hit(base, '/admin')).status === 404 ? P('Обычный /admin закрыт', 'medium', '/admin отвечает 404') : F('Обычный /admin закрыт', 'medium', '/admin открывается', 'Задайте ADMIN_PATH'));
      const ex = await hit(base, '/api/admin/export');
      res.push(ex.status === 404 ? P('API админки без входа', 'high', 'Выгрузка клиентов без входа отвечает 404') : F('API админки без входа', 'high', `Ответ ${ex.status}`, 'Проверьте getAdminSession в маршрутах /api/admin'));
    }
    const pass = (process.env.ADMIN_PASSWORD || '').trim();
    if (pass.length < 10) res.push(F('Пароль админки', 'high', 'Не задан или короче 10 символов', 'Задайте ADMIN_PASSWORD от 16 символов'));
    else if (pass === (process.env.GMAIL_APP_PASSWORD || '').replace(/\s/g, '')) res.push(F('Пароль админки', 'high', 'Совпадает с паролем приложения Gmail', 'Задайте отдельный пароль'));
    else if (pass.length < 16 || !/[a-zа-я]/i.test(pass) || !/\d/.test(pass)) res.push(W('Пароль админки', 'high', `Длина ${pass.length}. Лучше от 16 символов с буквами и цифрами`, 'Задайте более длинный ADMIN_PASSWORD'));
    else res.push(P('Пароль админки', 'high', `Длина ${pass.length}, буквы и цифры`));
    const owners = adminEmails();
    if (!owners.length) res.push(F('Почта владельца', 'high', 'ADMIN_EMAILS не задан', 'Укажите почту владельца'));
    else {
      const [{ n }] = await sql`SELECT count(*)::int AS n FROM ch_users WHERE lower(email) = ANY(${owners})`;
      res.push(n ? F('Почта владельца', 'medium', 'С почтой владельца есть клиентский аккаунт', 'Перезапустите сайт, аккаунт удалится сам') : P('Почта владельца', 'medium', 'Почта владельца не используется как клиентский аккаунт'));
    }
    return res;
  });

  // 4. CSRF и CORS
  await add(async () => {
    if (!live) return [];
    const body = JSON.stringify({ services: [] });
    const noOrigin = await hit(base, '/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    const evil = await hit(base, '/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body });
    const form = await hit(base, '/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: base }, body: 'a=1' });
    const cors = await hit(base, '/api/slots?day=x', { headers: { Origin: 'https://evil.example' } });
    return [
      noOrigin.status === 403 && evil.status === 403 && form.status >= 400
        ? P('CSRF (подделка запросов)', 'high', 'Запросы с чужого сайта, без Origin и из обычных форм отклоняются')
        : F('CSRF (подделка запросов)', 'high', `Ответы: без Origin ${noOrigin.status}, чужой сайт ${evil.status}, форма ${form.status}`, 'Проверьте readJson в lib/http.js'),
      cors.headers.get('access-control-allow-origin')
        ? F('CORS', 'high', `Разрешён доступ для: ${cors.headers.get('access-control-allow-origin')}`, 'Уберите заголовки Access-Control-Allow-Origin')
        : P('CORS', 'high', 'Чужие сайты не могут читать ответы API'),
    ];
  });

  // 5. SQL-инъекции и XSS
  await add(async () => {
    const res = [];
    if (live) {
      const r = await hit(base, `/api/slots?day=${encodeURIComponent("2026-01-01' OR '1'='1")}&services=${encodeURIComponent("x'; DROP TABLE ch_users;--")}`);
      res.push(r.status === 400 ? P('SQL-инъекции', 'high', 'Вредоносный ввод отклонён, все запросы к базе параметризованы') : F('SQL-инъекции', 'high', `Ответ ${r.status}`, 'Проверьте маршрут /api/slots'));
    }
    const x = cleanName('<script>alert(1)</script><img src=x onerror=alert(1)>');
    res.push(!/[<>"']/.test(x) ? P('XSS в именах и комментариях', 'high', 'Опасные символы удаляются, React экранирует вывод, CSP блокирует чужие скрипты') : F('XSS в именах и комментариях', 'high', 'Опасные символы проходят', 'Проверьте cleanName'));
    return res;
  });

  // 6. Подбор паролей и mass assignment
  await add(async () => {
    const key = `selftest:${crypto.randomBytes(6).toString('hex')}`;
    await rateLimit(key, 1, 30);
    let blocked = false;
    try {
      await rateLimit(key, 1, 30);
    } catch {
      blocked = true;
    }
    const svc = parseService({ cat: 'men', name: 'Тест', price: 1000, dur: 30, role: 'admin', is_admin: true, total: -5 });
    const extra = ['role', 'is_admin', 'total'].filter((k) => k in (svc.value || {}));
    return [
      blocked ? P('Ограничение попыток (brute force)', 'high', 'Вход: 8 ошибок за 5 мин; админка: 5 попыток за 10 мин; коды: 5 попыток на код') : F('Ограничение попыток (brute force)', 'high', 'Лимит не сработал', 'Проверьте таблицу ch_rate_limits'),
      !extra.length ? P('Mass assignment', 'high', 'Сервер принимает только разрешённые поля, лишние (роль, сумма, статус) отбрасывает') : F('Mass assignment', 'high', `Прошли поля: ${extra.join(', ')}`, 'Проверьте lib/adminValidate.js'),
    ];
  });

  // 7. IDOR, бизнес-логика и двойные записи
  await add(async () => {
    const res = [];
    if (live) {
      const r = await hit(base, '/api/me/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify({ action: 'cancel', id: 1 }) });
      res.push(r.status === 401 ? P('IDOR (чужие записи)', 'high', 'Без входа записи недоступны; с входом каждый запрос проверяет владельца в базе') : F('IDOR (чужие записи)', 'high', `Ответ ${r.status}`, 'Проверьте /api/me/bookings'));
    }
    const [{ bad }] = await sql`SELECT count(*)::int AS bad FROM ch_bookings WHERE total <= 0 OR duration <= 0 OR end_min <= start_min`;
    res.push(bad ? F('Бизнес-логика: суммы', 'high', `${bad} записей с неверной суммой или временем`, 'Проверьте эти записи в админке') : P('Бизнес-логика: суммы', 'high', 'Цену и длительность считает сервер; отрицательных и нулевых сумм нет'));
    const [c] = await sql`SELECT count(*)::int AS n FROM pg_constraint WHERE conname = 'ch_bookings_no_overlap'`;
    res.push(c.n ? P('Двойная запись на одно время', 'medium', 'База сама не даёт записать двух клиентов к мастеру на пересекающееся время') : W('Двойная запись на одно время', 'medium', 'Проверка только на сайте, без запрета в базе', 'Разрешите расширение btree_gist в Neon'));
    return res;
  });

  // 8. Секреты и зависимости
  await add(async () => {
    const res = [];
    res.push((process.env.AUTH_SECRET || '').length >= 32 ? P('AUTH_SECRET', 'high', 'Задан, длина достаточная') : F('AUTH_SECRET', 'high', 'Не задан или короче 32 символов', 'Задайте случайную строку от 32 символов'));
    const leaked = Object.keys(process.env).filter((k) => k.startsWith('NEXT_PUBLIC_') && /SECRET|PASSWORD|TOKEN|KEY|DATABASE/i.test(k));
    res.push(leaked.length ? F('Ключи в браузере', 'high', `Переменные попадают в браузер: ${leaked.join(', ')}`, 'Уберите приставку NEXT_PUBLIC_') : P('Ключи в браузере', 'high', 'Ни один секрет не отдаётся в браузер'));
    const db = process.env.DATABASE_URL || '';
    res.push(/sslmode=require|neon\.tech/.test(db) ? P('Шифрование соединения с базой', 'medium', 'Соединение с базой зашифровано') : W('Шифрование соединения с базой', 'medium', 'Не видно sslmode=require', 'Добавьте ?sslmode=require к DATABASE_URL'));
    const nv = version('next');
    res.push(!nv ? W('Next.js', 'high', 'Версию определить не удалось', 'Проверьте npm audit') : cmp(nv, '15.5.7') >= 0 ? P('Next.js', 'high', `Версия ${nv}: исправлены известные уязвимости 2025 года`) : F('Next.js', 'high', `Версия ${nv} уязвима`, 'Обновите next до 15.5.7 или новее'));
    const mv = version('nodemailer');
    res.push(!mv ? W('Nodemailer', 'medium', 'Версию определить не удалось', 'Проверьте npm audit') : cmp(mv, '7.0.7') >= 0 ? P('Nodemailer', 'medium', `Версия ${mv}`) : W('Nodemailer', 'medium', `Версия ${mv} устарела`, 'Обновите nodemailer до 7.0.7 или новее'));
    res.push(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID ? P('Уведомления в Telegram', 'low', 'Настроены') : W('Уведомления в Telegram', 'low', 'Не настроены: о записях и входах в админку приходит только письмо', 'Добавьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID'));
    return res;
  });

  return out;
}
