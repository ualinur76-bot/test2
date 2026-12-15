// Роли в админ-панели и что каждой можно. Владелец задаётся в Vercel (ADMIN_EMAILS), остальных добавляет он сам
export const ROLES = {
  owner: { title: 'Владелец', note: 'Всё, включая команду и безопасность' },
  manager: { title: 'Менеджер', note: 'Записи, сотрудники, услуги, клиенты, выгрузка в Excel' },
  reception: { title: 'Администратор', note: 'Записи: подтверждать, отменять, отмечать визит. Видит клиентов' },
  viewer: { title: 'Смотритель', note: 'Только смотрит записи. Телефоны клиентов скрыты, ничего не меняет' },
};

export const PERMS = {
  owner: ['bookings.view', 'bookings.edit', 'phones', 'export', 'staff', 'services', 'clients', 'team', 'security'],
  manager: ['bookings.view', 'bookings.edit', 'phones', 'export', 'staff', 'services', 'clients'],
  reception: ['bookings.view', 'bookings.edit', 'phones', 'clients'],
  viewer: ['bookings.view'],
};

export const TEAM_ROLES = ['manager', 'reception', 'viewer'];
export const can = (session, perm) => Boolean(session?.perms?.includes(perm));
