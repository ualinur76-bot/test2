import { SALON } from '@/lib/catalog';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <span>
          © {new Date().getFullYear()} {SALON.name}, {SALON.city}
        </span>
        <nav aria-label="Документы">
          <a href="/privacy">Политика конфиденциальности</a>
          <a href="/privacy#consent">Согласие на обработку персональных данных</a>
        </nav>
      </div>
    </footer>
  );
}
