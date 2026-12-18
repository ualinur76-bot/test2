import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

const MIMES = ['image/jpeg', 'image/png', 'image/webp'];

// Отдаём загруженные фото. Браузеру запрещено угадывать тип и выполнять что-либо из файла
export async function GET(_req, { params }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id || '')) return new NextResponse('Not found', { status: 404 });
  const [row] = await sql`SELECT mime, data FROM ch_images WHERE id = ${id}`;
  if (!row || !MIMES.includes(row.mime)) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(Buffer.from(row.data, 'base64'), {
    headers: {
      'Content-Type': row.mime,
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
}
