import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import path from 'path';
import fs from 'fs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const clip = db.prepare('SELECT * FROM clips WHERE id = ?').get(id) as any;
  if (!clip || !clip.thumbnail) {
    return NextResponse.json({ error: 'Thumbnail not found' }, { status: 404 });
  }

  const filePath = path.join(process.cwd(), 'clips', clip.date, clip.thumbnail);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'File not found' }, { status: 404 });
  }

  const fileBuffer = fs.readFileSync(filePath);
  return new NextResponse(fileBuffer, {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000',
    },
  });
}
