import { getAdminSession } from '@/lib/admin';
import { sql } from '@/lib/db';
import { nowInTz, dayText } from '@/lib/slots';
import { serviceById, masterById, fmtPrice } from '@/lib/catalog';
import { getServices, getBarbers } from '@/lib/data';
import { fmtPhone } from '@/lib/validate';
import { runSecurityCheck } from '@/lib/securityCheck';
import AdminGate from '@/components/admin/AdminGate';
import AdminBookings from '@/components/admin/AdminBookings';
import AdminLogout from '@/components/admin/AdminLogout';
import StaffEditor from '@/components/admin/StaffEditor';
import ServicesEditor from '@/components/admin/ServicesEditor';
import TeamEditor from '@/components/admin/TeamEditor';
import { ROLES, can } from '@/lib/roles';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Панель управления', robots: { index: false, follow: false } };

// Вкладка и право, которое нужно, чтобы её видеть
const VIEWS = [
  ['bookings', 'Записи', 'bookings.view'],
  ['staff', 'Сотрудники', 'staff'],
  ['services', 'Услуги', 'services'],
  ['clients', 'Клиенты', 'clients'],
  ['team', 'Команда', 'team'],
  ['security', 'Безопасность', 'security'],
];

const TABS = [
  ['new', 'Новые'],
  ['today', 'Сегодня'],
  ['upcoming', 'Предстоящие'],
  ['all', 'Все'],
];

const dt = (v) =>
  v ? new Date(v).toLocaleString('ru-RU', { timeZone: 'Asia/Qyzylorda', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-';



export default async function AdminPage({ searchParams }) {
  const s = await getAdminSession();
  if (!s) {
    return (
      <main className="admin" style={{ display: 'grid', placeItems: 'center', padding: 20 }}>
        <AdminGate />
      </main>
    );
  }

  const sp = await searchParams;
  const views = VIEWS.filter(([, , perm]) => can(s, perm));
  const view = views.some(([k]) => k === sp?.view) ? sp.view : views[0][0];

  return (
    <div className="admin">
      <div className="admin-top">
        <div className="wrap">
          <b style={{ fontSize: 18 }}>Чёлка · управление</b>
          <span className="muted hide-m">
            {s.email} · {ROLES[s.role].title}
          </span>
          <div className="header-right">
            <a href="/" className="mini">Сайт</a>
            <AdminLogout />
          </div>
        </div>
        <div className="wrap admin-nav">
          {views.map(([k, label]) => (
            <a key={k} href={`?view=${k}`} className={view === k ? 'on' : ''}>
              {label}
            </a>
          ))}
        </div>
      </div>
      <main className="wrap" style={{ paddingBottom: 60 }}>
        {view === 'bookings' && <BookingsView sp={sp} s={s} />}
        {view === 'staff' && <StaffView />}
        {view === 'services' && <ServicesView />}
        {view === 'clients' && <ClientsView />}
        {view === 'team' && <TeamView />}
        {view === 'security' && <SecurityView />}
      </main>
    </div>
  );
}

async function BookingsView({ sp, s }) {
  const phones = can(s, 'phones');
  const tab = TABS.some(([k]) => k === sp?.tab) ? sp.tab : 'new';
  const q = phones && typeof sp?.q === 'string' ? sp.q.trim().slice(0, 40) : '';
  const qLike = `%${q.replace(/[%_\\]/g, '')}%`;
  const today = nowInTz().day;
  const [services, barbers] = await Promise.all([getServices({ all: true }), getBarbers({ all: true })]);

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
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id, moved_at FROM ch_bookings
      WHERE phone ILIKE ${qLike} OR name ILIKE ${qLike} ORDER BY day DESC, slot DESC LIMIT 100`;
  } else if (tab === 'new') {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id, moved_at FROM ch_bookings
      WHERE status = 'new' ORDER BY day, slot LIMIT 200`;
  } else if (tab === 'today') {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id, moved_at FROM ch_bookings
      WHERE day = ${today}::date ORDER BY slot LIMIT 200`;
  } else if (tab === 'upcoming') {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id, moved_at FROM ch_bookings
      WHERE day >= ${today}::date AND status IN ('new','confirmed') ORDER BY day, slot LIMIT 200`;
  } else {
    rows = await sql`SELECT id, day::text AS day, slot, name, phone, services, total, master_id, status, comment, user_id, moved_at FROM ch_bookings
      ORDER BY created_at DESC LIMIT 200`;
  }

  const bookings = rows.map((r) => ({
    id: Number(r.id),
    when: `${dayText(r.day)}, ${r.slot}`,
    name: r.name,
    // Смотрителю телефоны клиентов не показываем
    phone: phones ? fmtPhone(r.phone) : `${fmtPhone(r.phone).slice(0, 8)}***-**-${r.phone.slice(-2)}`,
    phoneRaw: phones ? r.phone : '',
    services: r.services.map((id) => serviceById(id, services)?.name || id).join(', '),
    master: masterById(r.master_id, barbers)?.name || r.master_id,
    total: fmtPrice(r.total),
    status: r.status,
    comment: r.comment || '',
    registered: Boolean(r.user_id),
    moved: Boolean(r.moved_at),
  }));

  const load = await sql`SELECT master_id, count(*) AS n, coalesce(sum(duration),0) AS mins FROM ch_bookings
    WHERE day = ${today}::date AND status IN ('new','confirmed','done') GROUP BY master_id`;

  return (
    <>
      <div className="stats">
        <div className="stat"><small>Новые, ждут ответа</small><b>{stats.fresh}</b></div>
        <div className="stat"><small>Записей сегодня</small><b>{stats.today}</b></div>
        <div className="stat"><small>На 7 дней</small><b>{stats.week}</b></div>
        <div className="stat"><small>Ожидаемая выручка, 7 дней</small><b>{fmtPrice(Number(stats.week_sum))}</b></div>
        <div className="stat"><small>Клиентов (+за неделю)</small><b>{ustats.total} <span className="muted">+{ustats.week}</span></b></div>
      </div>

      <div className="row-head" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        <div className="chips">
          {TABS.map(([k, label]) => (
            <a key={k} href={`?view=bookings&tab=${k}`} className={`pill${!q && tab === k ? ' on' : ''}`}>{label}</a>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {phones && <form method="get" style={{ display: 'flex', gap: 8 }}>
            <input type="hidden" name="view" value="bookings" />
            <input name="q" defaultValue={q} className="input" style={{ height: 40, width: 200 }} placeholder="Имя или телефон" maxLength={40} />
            <button className="mini go" style={{ height: 40 }}>Найти</button>
          </form>}
          {can(s, 'export') && <a href="/api/admin/export" className="mini" style={{ height: 40 }}>Скачать CSV</a>}
        </div>
      </div>

      <AdminBookings items={bookings} canEdit={can(s, 'bookings.edit')} />

      <h2 style={{ marginTop: 28 }}>Загрузка мастеров сегодня</h2>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Мастер</th><th>Записей</th><th>Часов</th></tr></thead>
          <tbody>
            {barbers.filter((m) => m.active).map((m) => {
              const l = load.find((x) => x.master_id === m.id);
              return <tr key={m.id}><td>{m.name}</td><td>{l ? l.n : 0}</td><td>{l ? (Number(l.mins) / 60).toFixed(1) : 0}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

async function StaffView() {
  const [barbers, services] = await Promise.all([getBarbers({ all: true }), getServices({ all: true })]);
  const counts = await sql`SELECT master_id, count(*)::int AS n FROM ch_bookings WHERE status IN ('new','confirmed') GROUP BY master_id`;
  const upcoming = Object.fromEntries(counts.map((c) => [c.master_id, c.n]));
  return <StaffEditor items={barbers} services={services} upcoming={upcoming} />;
}

async function TeamView() {
  const team = await sql`SELECT email, name, role, active, created_at, last_login_at FROM ch_team ORDER BY created_at`;
  return (
    <TeamEditor
      items={team.map((t) => ({ email: t.email, name: t.name, role: t.role, active: t.active, lastLogin: dt(t.last_login_at) }))}
      roles={ROLES}
    />
  );
}

async function ServicesView() {
  const services = await getServices({ all: true });
  return <ServicesEditor items={services} />;
}

async function ClientsView() {
  const users = await sql`
    SELECT u.email, u.name, u.phone, u.google_sub IS NOT NULL AS google, u.password_hash IS NOT NULL AS has_pass, u.created_at, u.last_login_at,
      (SELECT count(*) FROM ch_bookings b WHERE b.user_id = u.id) AS visits
    FROM ch_users u ORDER BY u.created_at DESC LIMIT 200`;
  const [guests] = await sql`SELECT count(DISTINCT phone)::int AS n FROM ch_bookings WHERE user_id IS NULL`;
  const log = await sql`SELECT actor, action, ip, created_at FROM ch_audit_log ORDER BY created_at DESC LIMIT 40`;
  return (
    <div className="admin-grid">
      <div>
        <h2 style={{ marginTop: 24 }}>Клиенты с аккаунтом: {users.length}</h2>
        <p className="muted" style={{ marginBottom: 12 }}>Ещё {guests.n} человек записывались без аккаунта</p>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Клиент</th><th>Вход</th><th>Записей</th><th>Регистрация</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.email}>
                  <td><b>{u.name || '-'}</b><br /><span className="muted">{u.email}{u.phone ? ` · ${fmtPhone(u.phone)}` : ''}</span></td>
                  <td>{[u.google && 'Google', u.has_pass && 'Пароль'].filter(Boolean).join(', ') || 'Код'}</td>
                  <td>{u.visits}</td>
                  <td>{dt(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div>
        <h2 style={{ marginTop: 24 }}>Журнал действий</h2>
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
  );
}

const BADGE = { PASS: 'done', WARNING: 'new', FAIL: 'cancelled' };
const SEV = { high: 'Высокая', medium: 'Средняя', low: 'Низкая' };

async function SecurityView() {
  const report = await runSecurityCheck();
  const count = (st) => report.filter((r) => r.status === st).length;
  return (
    <>
      <div className="stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <div className="stat"><small>PASS, всё в порядке</small><b style={{ color: 'var(--ok)' }}>{count('PASS')}</b></div>
        <div className="stat"><small>WARNING, стоит поправить</small><b style={{ color: 'var(--warn)' }}>{count('WARNING')}</b></div>
        <div className="stat"><small>FAIL, проблема</small><b style={{ color: 'var(--bad)' }}>{count('FAIL')}</b></div>
      </div>
      <p className="muted" style={{ marginBottom: 12 }}>Проверка запускается при каждом открытии этой вкладки и проверяет только этот сайт</p>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Проверка</th><th>Статус</th><th>Серьёзность</th><th>Что найдено</th><th>Как исправить</th></tr></thead>
          <tbody>
            {report.map((r) => (
              <tr key={r.name}>
                <td><b>{r.name}</b></td>
                <td><span className={`status ${BADGE[r.status]}`}>{r.status}</span></td>
                <td>{SEV[r.severity]}</td>
                <td>{r.detail}</td>
                <td className="muted">{r.status === 'PASS' ? '-' : r.fix}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
