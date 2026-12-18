import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { SALON } from '@/lib/catalog';

export const metadata = { title: 'Страница не найдена', robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <Header user={null} />
      <main className="page center notfound">
        <div className="wrap">
          <p className="nf-code" aria-hidden="true">404</p>
          <h1 className="h2">Такой страницы нет</h1>
          <p className="lead">Возможно, ссылка устарела или в адресе опечатка. Запись и цены на главной</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 24 }}>
            <a href="/" className="btn">На главную</a>
            <a href="/#booking" className="btn btn-soft">Записаться</a>
          </div>
          <p className="muted" style={{ marginTop: 24 }}>
            Или позвоните: <a href={SALON.phoneHref} className="link">{SALON.phone}</a>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
