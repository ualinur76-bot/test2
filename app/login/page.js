import { redirect } from 'next/navigation';
import Header from '@/components/Header';
import LoginForm from '@/components/LoginForm';
import { getPublicUser } from '@/lib/session';
import { photo } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Вход', robots: { index: false } };

export default async function LoginPage({ searchParams }) {
  if (await getPublicUser()) redirect('/account');
  const sp = await searchParams;
  return (
    <>
      <Header user={null} />
      <main className="auth">
        <div className="auth-pic">
          <img src={photo('photo-1599351431202-1e0f0137899a', 1200)} alt="" />
        </div>
        <div className="auth-box">
          <div className="auth-card">
            <h1>Вход</h1>
            <p className="muted" style={{ marginTop: 6 }}>Почта и пароль или аккаунт Google</p>
            <LoginForm googleError={sp?.error === 'google'} why={typeof sp?.why === 'string' ? sp.why : ''} g={typeof sp?.g === 'string' ? sp.g : ''} />
          </div>
        </div>
      </main>
    </>
  );
}
