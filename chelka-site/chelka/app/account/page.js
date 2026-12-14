import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AccountBookings from '@/components/AccountBookings';
import AccountProfile from '@/components/AccountProfile';
import LogoutButton from '@/components/LogoutButton';
import { getSession, isAdminEmail } from '@/lib/session';
import { sql } from '@/lib/db';
import { serviceById, masterById, fmtPrice } from '@/lib/catalog';
import { getServices, getBarbers } from '@/lib/data';
import { dayText, nowInTz } from '@/lib/slots';
import { fmtPhone } from '@/lib/validate';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Личный кабинет', robots: { index: false } };

export default async function AccountPage() {
  const s = await getSession();
  if (!s) redirect('/login');
  const u = s.user;
  // Кнопку админки видит только владелец, адрес не попадает на страницы других людей
  const adminPath = isAdminEmail(u.email) ? (process.env.ADMIN_PATH || '').replace(/[^a-zA-Z0-9_-]/g, '') : '';
  const [services, barbers] = await Promise.all([getServices({ all: true }), getBarbers({ all: true })]);

  // Только записи этого пользователя: фильтр по user_id прямо в запросе
  const rows = await sql`
    SELECT id, day::text AS day, slot, services, total, master_id, status
    FROM ch_bookings WHERE user_id = ${u.id}
    ORDER BY day DESC, slot DESC LIMIT 100`;
  const now = nowInTz();
  const items = rows.map((r) => {
    const future = r.day > now.day || (r.day === now.day && r.slot > `${String(Math.floor(now.minutes / 60)).padStart(2, '0')}:${String(now.minutes % 60).padStart(2, '0')}`);
    const active = ['new', 'confirmed'].includes(r.status);
    return {
      id: Number(r.id),
      when: `${dayText(r.day)}, ${r.slot}`,
      serviceIds: r.services,
      services: r.services.map((id) => serviceById(id, services)?.name || id).join(', '),
      masterId: r.master_id,
      master: masterById(r.master_id, barbers)?.name || '',
      total: fmtPrice(r.total),
      status: r.status,
      upcoming: active && future,
      canChange: active && r.day >= now.day,
    };
  });

  return (
    <>
      <Header user={{ name: u.name, email: u.email, avatar: u.avatar }} />
      <main className="page">
        <div className="wrap" style={{ maxWidth: 760 }}>
          <div className="row-head" style={{ flexWrap: 'wrap' }}>
            <div>
              <h1 className="h2">{u.name ? `${u.name}, ваши записи` : 'Ваши записи'}</h1>
              <p className="muted" style={{ marginTop: 6 }}>
                {u.email}
                {u.phone ? ` · ${fmtPhone(u.phone)}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {adminPath && (
                <a href={`/${adminPath}`} className="btn btn-soft">Админ-панель</a>
              )}
              <a href="/#booking" className="btn">Новая запись</a>
            </div>
          </div>

          <AccountBookings items={items} />

          <AccountProfile name={u.name || ''} phone={u.phone || ''} />

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 24 }}>
            <a href="/reset" className="btn btn-ghost btn-sm">Сменить пароль</a>
            <LogoutButton />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
