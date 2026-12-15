import { handler, readJson, json, fail, audit, ipOf } from '@/lib/http';
import { sql } from '@/lib/db';
import { requirePerm } from '@/lib/admin';
import { isAdminEmail } from '@/lib/session';
import { normEmail, cleanName } from '@/lib/validate';
import { cleanPerms } from '@/lib/roles';
import { cleanText } from '@/lib/validate';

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
    const name = cleanName(body.name);
    const role = cleanText(body.role, 40) || 'Помощник';
    // Сохраняются только известные галочки; «Команда» и «Безопасность» помощнику дать нельзя
    const perms = cleanPerms(body.perms);
    await sql`
      INSERT INTO ch_team (email, name, role, perms, active, added_by) VALUES (${email}, ${name}, ${role}, ${perms}, true, ${s.email})
      ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role, perms = EXCLUDED.perms, active = true`;
    await audit(s.email, 'admin.team_save', { email, role, perms }, ipOf(req));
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
