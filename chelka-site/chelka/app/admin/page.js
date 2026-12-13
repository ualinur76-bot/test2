import { notFound } from 'next/navigation';
import { getSession } from '@/lib/session';
import { sql } from '@/lib/db';
import { nowInTz, dayText } from '@/lib/slots';
import { serviceById, masterById, fmtPrice, MASTERS } from '@/lib/catalog';
import { fmtPhone } from '@/lib/validate';
import AdminGate from '@/components/admin/AdminGate';
import AdminBookings from '@/components/admin/AdminBookings';
import LogoutButton from '@/components/LogoutButton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Панель управления', robots: { index: false, follow: false } };

const TABS = [
  ['new', 'Новые'],
  ['today', 'Сегодня'],
  ['upcoming', 'Предстоящие'],
  ['all', 'Все'],
];

const dt = (v) =>
  v ? new Date(v).toLocaleString('ru-RU', { timeZone: 'Asia/Qyzylorda', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-';

export default async function AdminPage({ searchParams }) {
  const s = await getSession();
  // Посторонний видит обычную 404, как будто страницы нет
  if (!s?.isAdmin) notFound();

  if (!s.adminVerified) {
    const [name, domain] = s.user.email.split('@');
    const masked = `${name.slice(0, 2)}${'•'.repeat(Math.max(2, name.length - 2))}@${domain}`;
    return (
      <main className="admin" style={{ display: 'grid', placeItems: 'center', padding: 20 }}>
        <AdminGate email={masked} />
      </main>
    );
  }

  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp?.tab) ? sp.tab : 'new';
  const q = typeof sp?.q === 'string' ? sp.q.trim().slice(0, 40) : '';
  const qLike = `%${q.replace(/[%_\\]/g, '')}%`;
  const today = nowInTz().day;

  const [stats] = await sql`
    SELECT
      count(*) FILTER (WHERE day = ${today}::date AND status IN ('new','confirmed','done')) AS today,
      count(*) FILTER (WHERE status = 'new') AS fresh,
      count(*) FILTER (WHERE day BETWEEN ${today}::date AND ${today}::date + 6 AND status IN ('new','confirmed')) AS week,
      coalesce(sum(total) FILTER (WHERE day BETWEEN ${today}::date AND ${today}::date + 6 AND status IN ('new','confirmed')), 0) AS week_sum
    FROM ch_bookings`;
  const [ustats] = await sql`SELECT count(*) AS total, count(*) FILTER (WHERE created_at > now() - interval '7 days') AS week FROM ch_users`;

  let rows;
  if (q) {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id FROM ch_bookings
      WHERE phone ILIKE ${qLike} OR name ILIKE ${qLike} ORDER BY day DESC, slot DESC LIMIT 100`;
  } else if (tab === 'new') {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id FROM ch_bookings
      WHERE status = 'new' ORDER BY day, slot LIMIT 200`;
  } else if (tab === 'today') {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id FROM ch_bookings
      WHERE day = ${today}::date ORDER BY slot LIMIT 200`;
  } else if (tab === 'upcoming') {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id FROM ch_bookings
      WHERE day >= ${today}::date AND status IN ('new','confirmed') ORDER BY day, slot LIMIT 200`;
  } else {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id FROM ch_bookings
      ORDER BY created_at DESC LIMIT 200`;
  }

  const bookings = rows.map((r) => ({
    id: Number(r.id),
    when: `${dayText(r.day)}, ${r.slot}`,
    name: r.name,
    phone: fmtPhone(r.phone),
    phoneRaw: r.phone,
    services: r.services.map((id) => serviceById(id)?.name || id).join(', '),
    master: masterById(r.master_id)?.name || r.master_id,
    total: fmtPrice(r.total),
    status: r.status,
    comment: r.comment || '',
    registered: Boolean(r.user_id),
  }));

  const load = await sql`SELECT master_id, count(*) AS n, coalesce(sum(duration),0) AS mins FROM ch_bookings
    WHERE day = ${today}::date AND status IN ('new','confirmed','done') GROUP BY master_id`;
  const users = await sql`SELECT email, name, google_sub IS NOT NULL AS google, created_at, last_login_at FROM ch_users ORDER BY created_at DESC LIMIT 30`;
  const log = await sql`SELECT actor, action, ip, created_at FROM ch_audit_log ORDER BY created_at DESC LIMIT 30`;

  return (
    <div className="admin">
      <div className="admin-top">
        <div className="wrap">
          <b style={{ fontSize: 18 }}>Чёлка · управление</b>
          <span className="muted hide-m">{s.user.email}</span>
          <div className="header-right">
            <a href="/" className="mini">Сайт</a>
            <a href="/api/admin/export" className="mini go">Скачать CSV</a>
            <LogoutButton className="mini" />
          </div>
        </div>
      </div>

      <main className="wrap" style={{ paddingBottom: 60 }}>
        <div className="stats">
          <div className="stat"><small>Новые, ждут ответа</small><b>{stats.fresh}</b></div>
          <div className="stat"><small>Записей сегодня</small><b>{stats.today}</b></div>
          <div className="stat"><small>На 7 дней</small><b>{stats.week}</b></div>
          <div className="stat"><small>Ожидаемая выручка, 7 дней</small><b>{fmtPrice(Number(stats.week_sum))}</b></div>
          <div className="stat"><small>Клиентов в базе (+за неделю)</small><b>{ustats.total} <span className="muted">+{ustats.week}</span></b></div>
        </div>

        <div className="row-head" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
          <div className="chips">
            {TABS.map(([k, label]) => (
              <a key={k} href={`?tab=${k}`} className={`pill${!q && tab === k ? ' on' : ''}`}>{label}</a>
            ))}
          </div>
          <form method="get" style={{ display: 'flex', gap: 8 }}>
            <input name="q" defaultValue={q} className="input" style={{ height: 40, width: 220 }} placeholder="Имя или телефон" maxLength={40} />
            <button className="mini go" style={{ height: 40 }}>Найти</button>
          </form>
        </div>

        <AdminBookings items={bookings} />

        <div className="admin-grid">
          <div>
            <h2>Загрузка мастеров сегодня</h2>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Мастер</th><th>Записей</th><th>Часов</th></tr></thead>
                <tbody>
                  {MASTERS.map((m) => {
                    const l = load.find((x) => x.master_id === m.id);
                    return (
                      <tr key={m.id}><td>{m.name}</td><td>{l ? l.n : 0}</td><td>{l ? (Number(l.mins) / 60).toFixed(1) : 0}</td></tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h2 style={{ marginTop: 28 }}>Новые клиенты</h2>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Клиент</th><th>Вход</th><th>Регистрация</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.email}>
                      <td><b>{u.name || '-'}</b><br /><span className="muted">{u.email}</span></td>
                      <td>{u.google ? 'Google' : 'Почта'}</td>
                      <td>{dt(u.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h2>Журнал действий</h2>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Когда</th><th>Кто</th><th>Действие</th></tr></thead>
                <tbody>
                  {log.map((l, i) => (
                    <tr key={i}>
                      <td>{dt(l.created_at)}</td>
                      <td style={{ wordBreak: 'break-all' }}>{l.actor}<br /><span className="muted">{l.ip}</span></td>
                      <td>{l.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
