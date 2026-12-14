import { NextResponse } from 'next/server';
import { safeEqual, audit, ipOf, rateLimit, siteUrl, HttpError } from '@/lib/http';
import { normEmail, cleanName } from '@/lib/validate';
import { createSession, upsertUser, isAdminEmail } from '@/lib/session';
import { sql } from '@/lib/db';
import { googleCreds } from '@/lib/google';

export const runtime = 'nodejs';

export async function GET(req) {
  const base = siteUrl(req);
  const fail = (why, g = '') => {
    console.error('google auth:', why, g);
    const code = ['state', 'token', 'userinfo', 'email', 'denied', 'rate', 'session', 'reserved'].includes(why) ? why : 'server';
    const gq = /^[a-z0-9_]{2,40}$/.test(g) ? `&g=${g}` : '';
    const r = NextResponse.redirect(`${base}/${why === 'exists' ? 'register?error=exists' : `login?error=google&why=${code}${gq}`}`);
    clear(r);
    return r;
  };
  const state = new URL(req.url).searchParams.get('state') || '';
  const cookieName = `gs_${state.slice(0, 16).replace(/[^\w-]/g, '')}`;
  const clear = (r) => r.cookies.set(cookieName, '', { path: '/api/auth/google', maxAge: 0 });

  try {
    await rateLimit(`google:ip:${ipOf(req)}`, 30, 300);
    const params = new URL(req.url).searchParams;
    if (params.get('error')) return fail('denied', String(params.get('error')).slice(0, 40));
    const code = params.get('code');
    const [savedState, verifier, mode] = (req.cookies.get(cookieName)?.value || '').split('.');
    if (!code || !state || !savedState || !verifier || !safeEqual(state, savedState)) {
      // Попытка устарела (например, окно Google долго было открыто): один раз начинаем вход заново
      if (!req.cookies.get('g_retry')) {
        const r = NextResponse.redirect(`${base}/api/auth/google`);
        r.cookies.set('g_retry', '1', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google', maxAge: 60 });
        return r;
      }
      return fail('state');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: googleCreds().id,
        client_secret: googleCreds().secret,
        redirect_uri: `${base}/api/auth/google/callback`,
        grant_type: 'authorization_code',
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) {
      const body = await tokenRes.text();
      console.error('google token', tokenRes.status, body.slice(0, 300));
      let g = '';
      try {
        g = String(JSON.parse(body).error || '');
      } catch {}
      return fail('token', g);
    }
    const { access_token } = await tokenRes.json();

    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!infoRes.ok) return fail('userinfo');
    const info = await infoRes.json();

    const email = normEmail(info.email);
    if (!email || info.email_verified !== true || !info.sub) return fail('email');
    // Почта владельца входит только в админку, по своему адресу и паролю
    if (isAdminEmail(email)) return fail('reserved');

    // Регистрация через Google, а аккаунт уже есть: отправляем на вход
    if (mode === 'register') {
      const found = await sql`SELECT id FROM ch_users WHERE email = ${email} OR google_sub = ${String(info.sub)} LIMIT 1`;
      if (found.length) return fail('exists');
    }

    const avatar = typeof info.picture === 'string' && info.picture.startsWith('https://') ? info.picture.slice(0, 500) : null;
    let user;
    try {
      user = await upsertUser({ email, name: cleanName(info.name), googleSub: String(info.sub), avatar });
      await createSession(user.id);
    } catch (e) {
      console.error('google session', e);
      return fail('session', String(e?.code || '').toLowerCase().replace(/[^a-z0-9_]/g, '') || 'db');
    }
    await audit(email, user.created ? 'user.register' : 'user.login', { via: 'google' }, ipOf(req));

    const res = NextResponse.redirect(`${base}/account`);
    clear(res);
    res.cookies.set('g_retry', '', { path: '/api/auth/google', maxAge: 0 });
    return res;
  } catch (e) {
    if (e instanceof HttpError && e.status === 429) return fail('rate');
    console.error('google callback', e);
    return fail('server');
  }
}
