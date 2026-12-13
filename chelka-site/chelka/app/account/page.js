import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AccountBookings from '@/components/AccountBookings';
import LogoutButton from '@/components/LogoutButton';
import { getSession } from '@/lib/session';
import { sql } from '@/lib/db';
import { serviceById, masterById, fmtPrice } from '@/lib/catalog';
import { dayText, nowInTz } from '@/lib/slots';
import { fmtPhone } from '@/lib/validate';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Мои записи', robots: { index: false } };

export default async function AccountPage() {
  const s = await getSession();
  if (!s) redirect('/login');
  const u = s.user;

  const rows = await sql`
    SELECT id, day::text AS day, slot, services, total, master_id, status
    FROM ch_bookings WHERE user_id = ${u.id}
    ORDER BY day DESC, slot DESC LIMIT 50`;
  const today = nowInTz().day;
  const list = rows.map((r) => ({
    id: Number(r.id),
    when: `${dayText(r.day)}, ${r.slot}`,
    services: r.services.map((id) => serviceById(id)?.name || id).join(', '),
    master: masterById(r.master_id)?.name || '',
    total: fmtPrice(r.total),
    status: r.status,
    canCancel: ['new', 'confirmed'].includes(r.status) && r.day >= today,
  }));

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
            <a href="/#booking" className="btn">Новая запись</a>
          </div>
          <div style={{ marginTop: 24 }}>
            <AccountBookings items={list} />
          </div>
          <div style={{ marginTop: 32 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a href="/reset" className="btn btn-ghost btn-sm">Сменить пароль</a>
              <LogoutButton />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
