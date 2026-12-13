import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import LoginForm from '@/components/LoginForm';
import { getPublicUser } from '@/lib/session';
import { photo } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Регистрация', robots: { index: false } };

export default async function RegisterPage({ searchParams }) {
  const sp = await searchParams;
  if (await getPublicUser()) redirect('/account');
  return (
    <>
      <Header user={null} />
      <main className="auth">
        <div className="auth-pic">
          <img src={photo('photo-1634449571010-02389ed0f9b0', 1200)} alt="" />
        </div>
        <div className="auth-box">
          <div className="auth-card">
            <h1>Регистрация</h1>
            <p className="muted" style={{ marginTop: 6 }}>Аккаунт нужен, чтобы видеть свои записи и отменять их в один клик</p>
            <LoginForm mode="register" why={sp?.error === 'exists' ? 'exists' : ''} />
          </div>
        </div>
      </main>
    </>
  );
}
