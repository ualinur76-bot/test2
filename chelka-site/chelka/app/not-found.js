export const metadata = { title: 'Страница не найдена', robots: { index: false } };

export default function NotFound() {
  return (
    <main className="page center" style={{ minHeight: '70vh', display: 'grid', placeItems: 'center' }}>
      <div className="wrap">
        <h1 className="h2">Такой страницы нет</h1>
        <p className="lead">Возможно, ссылка устарела</p>
        <a href="/" className="btn" style={{ marginTop: 24 }}>
          На главную
        </a>
      </div>
    </main>
  );
}
