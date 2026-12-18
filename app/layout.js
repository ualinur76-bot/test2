import { Manrope } from 'next/font/google';
import { headers } from 'next/headers';
import './globals.css';

const font = Manrope({ subsets: ['latin', 'cyrillic'], display: 'swap', variable: '--font', weight: ['400', '500', '600', '700', '800'] });

export const metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  title: { default: 'Парикмахерская «Чёлка» в Кызылорде: онлайн-запись', template: '%s | Чёлка' },
  description: 'Мужские, женские и детские стрижки в Кызылорде. Цены от 1 500 ₸, свободное время на 14 дней вперёд, запись онлайн за минуту без предоплаты',
  openGraph: { type: 'website', locale: 'ru_KZ', siteName: 'Чёлка' },
};

export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' };

export default async function RootLayout({ children }) {
  // Чтение заголовков делает страницу динамической: Next.js подставит nonce из CSP в свои скрипты
  await headers();
  return (
    <html lang="ru" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
