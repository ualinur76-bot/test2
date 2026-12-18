import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { siteUrl } from '@/lib/http';
import { googleCreds } from '@/lib/google';

export const runtime = 'nodejs';

// Вход через Google по протоколу OAuth 2.0 с PKCE и проверкой state
export async function GET(req) {
  const { id } = googleCreds();
  if (!id) return NextResponse.redirect(new URL('/login?error=google&why=config', req.url));

  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: id,
    redirect_uri: `${siteUrl(req)}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();

  const res = NextResponse.redirect(url);
  const mode = new URL(req.url).searchParams.get('mode') === 'register' ? 'register' : 'login';
  // Отдельная cookie на каждую попытку: вход из двух вкладок сразу не ломает друг друга
  res.cookies.set(`gs_${state.slice(0, 16)}`, `${state}.${verifier}.${mode}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth/google',
    maxAge: 1800,
  });
  return res;
}
