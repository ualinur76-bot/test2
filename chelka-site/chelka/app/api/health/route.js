import { NextResponse } from 'next/server';
import { dbStatus } from '@/lib/db';
import { googleCheck } from '@/lib/google';
import { smtpStatus } from '@/lib/mail';
import { adminPasswordSet } from '@/lib/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Проверка настроек: показывает только «есть / нет», сами ключи никогда не выводятся
export async function GET() {
  const has = (k) => (process.env[k] ? 'есть' : 'НЕТ');
  const secret = process.env.AUTH_SECRET || '';
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s/g, '');
  return NextResponse.json(
    {
      database: await dbStatus(),
      SITE_URL: process.env.SITE_URL || 'НЕТ',
      AUTH_SECRET: secret.length >= 32 ? 'есть' : 'НЕТ или короче 32 символов',
      ...googleCheck(),
      GMAIL_USER: has('GMAIL_USER'),
      GMAIL_APP_PASSWORD: !gmailPass ? 'НЕТ' : /^[a-z]{16}$/.test(gmailPass) ? 'есть' : 'не похож на пароль приложения (нужно 16 букв)',
      gmail_login: gmailPass ? await smtpStatus() : 'нет пароля',
      ADMIN_EMAILS: has('ADMIN_EMAILS'),
      ADMIN_PATH: has('ADMIN_PATH'),
      ADMIN_PASSWORD: adminPasswordSet() ? 'есть' : 'НЕТ или короче 10 символов',
    },
    { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
  );
}
