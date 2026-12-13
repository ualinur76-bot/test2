import { NextResponse } from 'next/server';

// Строгая политика безопасности контента: браузер выполнит только наши скрипты с одноразовым nonce
function buildCsp(nonce) {
  const dev = process.env.NODE_ENV !== 'production';
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https://images.unsplash.com https://*.googleusercontent.com`,
    `font-src 'self'`,
    `connect-src 'self'`,
    `frame-src https://yandex.kz https://yandex.ru`,
    `frame-ancestors 'none'`,
    `base-uri 'none'`,
    `form-action 'self'`,
    `object-src 'none'`,
    dev ? '' : 'upgrade-insecure-requests',
  ]
    .filter(Boolean)
    .join('; ');
}

export function middleware(req) {
  const { pathname, search } = req.nextUrl;
  const adminPath = (process.env.ADMIN_PATH || '').replace(/[^a-zA-Z0-9_-]/g, '');

  // Админка доступна только по секретному адресу. Обычный /admin отвечает 404
  let rewrite = null;
  if (adminPath) {
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      return new NextResponse('Not found', { status: 404 });
    }
    if (pathname === `/${adminPath}`) rewrite = '/admin';
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const reqHeaders = new Headers(req.headers);
  reqHeaders.set('x-nonce', nonce);
  reqHeaders.set('content-security-policy', csp);

  const res = rewrite
    ? NextResponse.rewrite(new URL(rewrite + search, req.url), { request: { headers: reqHeaders } })
    : NextResponse.next({ request: { headers: reqHeaders } });

  res.headers.set('Content-Security-Policy', csp);
  if (rewrite || pathname === '/admin' || pathname.startsWith('/account') || pathname.startsWith('/login') || pathname.startsWith('/register') || pathname.startsWith('/reset')) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    res.headers.set('Cache-Control', 'no-store');
  }
  return res;
}

export const config = {
  matcher: [
    {
      source: '/((?!api/|_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
