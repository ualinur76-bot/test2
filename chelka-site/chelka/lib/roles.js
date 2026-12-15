// Права в админ-панели. Владелец (ADMIN_EMAILS в Vercel) может всё.
// Помощникам владелец сам отмечает галочками, что им можно
export const GRANTABLE = [
  ['bookings.edit', 'Менять записи', 'подтверждать, отменять, отмечать визит'],
  ['phones', 'Видеть телефоны клиентов', 'и искать по имени и телефону'],
  ['clients', 'Клиенты', 'список клиентов и журнал действий'],
  ['staff', 'Сотрудники', 'добавлять и менять мастеров'],
  ['services', 'Услуги и цены', 'добавлять и менять услуги'],
  ['export', 'Выгрузка в Excel', 'скачивать все записи'],
];

export const OWNER_PERMS = ['bookings.view', 'bookings.edit', 'phones', 'export', 'staff', 'services', 'clients', 'team', 'security'];

// Быстрые наборы галочек при добавлении
export const PRESETS = [
  ['Менеджер', ['bookings.edit', 'phones', 'clients', 'staff', 'services', 'export']],
  ['Администратор', ['bookings.edit', 'phones', 'clients']],
  ['Смотритель', []],
];

const allowed = new Set(GRANTABLE.map(([k]) => k));
// Записи видят все помощники. Команду и безопасность меняет только владелец
export const cleanPerms = (list) => ['bookings.view', ...new Set((Array.isArray(list) ? list : []).filter((p) => allowed.has(p)))];

export const can = (session, perm) => Boolean(session?.perms?.includes(perm));
