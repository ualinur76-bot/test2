import { handler, readJson, json, fail, audit, ipOf } from '@/lib/http';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/admin';
import { isAdminEmail } from '@/lib/session';
import { normEmail, cleanName } from '@/lib/validate';
import { TEAM_ROLES } from '@/lib/roles';

export const runtime = 'nodejs';

// Команду меняет только владелец
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const s = await requirePerm('team');
  if (!s) return fail('Not found', 404);

  const email = normEmail(body.email);
  if (!email) return fail('Введите Gmail помощника');
  if (isAdminEmail(email)) return fail('Это почта владельца, у неё и так полный доступ');

  if (body.action === 'save') {
    if (!TEAM_ROLES.includes(body.role)) return fail('Выберите роль');
    const name = cleanName(body.name);
    const active = body.active !== false;
    await sql`
      INSERT INTO ch_team (email, name, role, active, added_by) VALUES (${email}, ${name}, ${body.role}, ${active}, ${s.email})
      ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role, active = EXCLUDED.active`;
    // При смене роли или отключении закрываем его открытые входы
    await sql`DELETE FROM ch_admin_sessions WHERE email = ${email}`;
    await audit(s.email, 'admin.team_save', { email, role: body.role, active }, ipOf(req));
    return json({ ok: true });
  }

  if (body.action === 'delete') {
    await sql`DELETE FROM ch_team WHERE email = ${email}`;
    await sql`DELETE FROM ch_admin_sessions WHERE email = ${email}`;
    await audit(s.email, 'admin.team_delete', { email }, ipOf(req));
    return json({ ok: true });
  }

  return fail('Неверный запрос');
});
