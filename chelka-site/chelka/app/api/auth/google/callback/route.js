import { NextResponse } from 'next/server';
import { safeEqual, audit, ipOf, rateLimit, siteUrl } from '@/lib/http';
import { normEmail, cleanName } from '@/lib/validate';
import { createSession, upsertUser } from '@/lib/session';

export const runtime = 'nodejs';

export async function GET(req) {
  const base = siteUrl(req);
  const fail = (why) => {
    console.error('google auth:', why);
    const code = ['state', 'token', 'userinfo', 'email'].includes(why) ? why : 'server';
    const r = NextResponse.redirect(`${base}/login?error=google&why=${code}`);
    r.cookies.set('g_oauth', '', { path: '/api/auth/google', maxAge: 0 });
    return r;
  };

  try {
    await rateLimit(`google:ip:${ipOf(req)}`, 20, 900);
    const params = new URL(req.url).searchParams;
    const code = params.get('code');
    const state = params.get('state');
    const [savedState, verifier] = (req.cookies.get('g_oauth')?.value || '').split('.');
    if (!code || !state || !savedState || !verifier || !safeEqual(state, savedState)) return fail('state');

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${base}/api/auth/google/callback`,
        grant_type: 'authorization_code',
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) console.error('google token', tokenRes.status, (await tokenRes.text()).slice(0, 300));
      return fail('token');
    const { access_token } = await tokenRes.json();

    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!infoRes.ok) return fail('userinfo');
    const info = await infoRes.json();

    const email = normEmail(info.email);
    if (!email || info.email_verified !== true || !info.sub) return fail('email');

    const avatar = typeof info.picture === 'string' && info.picture.startsWith('https://') ? info.picture.slice(0, 500) : null;
    const user = await upsertUser({ email, name: cleanName(info.name), googleSub: String(info.sub), avatar });
    await createSession(user.id);
    await audit(email, user.created ? 'user.register' : 'user.login', { via: 'google' }, ipOf(req));

    const res = NextResponse.redirect(`${base}/account`);
    res.cookies.set('g_oauth', '', { path: '/api/auth/google', maxAge: 0 });
    return res;
  } catch (e) {
    console.error('google callback', e);
    return fail('server');
  }
}
