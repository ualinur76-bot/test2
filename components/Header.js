import Logo from './Logo';

export default function Header({ user, landing = false }) {
  const initial = (user?.name || user?.email || '?').trim()[0]?.toUpperCase();
  return (
    <header className="header">
      <div className="wrap">
        <Logo />
        {landing && (
          <nav className="nav" aria-label="Разделы">
            <a href="#services">Услуги и цены</a>
            <a href="#masters">Мастера</a>
            <a href="#contacts">Контакты</a>
          </nav>
        )}
        <div className="header-right">
          {landing && (
            <a href="#booking" className="btn btn-sm hide-m">
              Записаться
            </a>
          )}
          {user ? (
            <a href="/account" className="avatar" aria-label="Личный кабинет">
              {user.avatar ? <img src={user.avatar} alt="" referrerPolicy="no-referrer" /> : initial}
            </a>
          ) : (
            <>
              <a href="/login" className="btn btn-sm btn-ghost">
                Войти
              </a>
              <a href="/register" className="btn btn-sm btn-soft hide-xs">
                Регистрация
              </a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
