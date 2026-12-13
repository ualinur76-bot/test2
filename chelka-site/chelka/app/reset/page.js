import Header from '@/components/Header';
import LoginForm from '@/components/LoginForm';
import { photo } from '@/lib/catalog';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Восстановление пароля', robots: { index: false } };

export default async function ResetPage() {
  return (
    <>
      <Header user={null} />
      <main className="auth">
        <div className="auth-pic">
          <img src={photo('photo-1634449571010-02389ed0f9b0', 1200)} alt="" />
        </div>
        <div className="auth-box">
          <div className="auth-card">
            <h1>Новый пароль</h1>
            <p className="muted" style={{ marginTop: 6 }}>Пришлём код на почту, потом зададите новый пароль</p>
            <LoginForm mode="reset" />
          </div>
        </div>
      </main>
    </>
  );
}
