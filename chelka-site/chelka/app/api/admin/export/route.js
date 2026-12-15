import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/admin';
import { audit, ipOf } from '@/lib/http';
import { can } from '@/lib/roles';
import { maskedPhone } from '@/lib/validate';
import { masterById, serviceById } from '@/lib/catalog';
import { getServices, getBarbers } from '@/lib/data';

export const runtime = 'nodejs';

// Экранирование и защита от формул в Excel (=, +, -, @ в начале ячейки)
const cell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req) {
  const s = await requirePerm('export');
  if (!s) return new NextResponse('Not found', { status: 404 });

  const rows = await sql`
    SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, created_at
    FROM ch_bookings ORDER BY day DESC, slot DESC LIMIT 5000`;
  const [services, barbers] = await Promise.all([getServices({ all: true }), getBarbers({ all: true })]);
  const head = ['ID', 'Дата', 'Время', 'Клиент', 'Телефон', 'Услуги', 'Мастер', 'Статус', 'Создано'];
  const lines = rows.map((r) =>
    [r.id, r.day, r.slot, r.name, can(s, 'phones') ? r.phone : maskedPhone(r.phone), r.services.map((id) => serviceById(id, services)?.name || id).join('; '),
      masterById(r.master_id, barbers)?.name || r.master_id, r.status, new Date(r.created_at).toISOString()].map(cell).join(','),
  );
  await audit(s.email, 'admin.export', { rows: rows.length }, ipOf(req));
  return new NextResponse(`﻿${[head.map(cell).join(','), ...lines].join('\r\n')}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="bookings.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
