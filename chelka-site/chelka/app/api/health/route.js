import { NextResponse } from 'next/server';
import { dbStatus } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Публично только «работает / не работает». Подробная проверка настроек: админка → Безопасность
export async function GET() {
  const db = await dbStatus();
  return NextResponse.json({ status: db === 'ok' ? 'ok' : 'problem' }, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}
