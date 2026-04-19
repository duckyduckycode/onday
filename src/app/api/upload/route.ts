import { NextRequest, NextResponse } from 'next/server';
import { addClipToDb, ensureDirs, generateThumbnail, getClipDuration } from '@/lib/clips';
import { formatDate } from '@/lib/utils';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('video') as File | null;
    const caption = (formData.get('caption') as string) || '';
    const location = (formData.get('location') as string) || '';
    const nickname = (formData.get('nickname') as string) || 'Anonymous';

    if (!file) {
      return NextResponse.json({ error: 'No video file provided' }, { status: 400 });
    }

    // Validate file type (check extension too, since MIME can be missing)
    const validTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo', ''];
    const validExts = ['mp4', 'mov', 'webm'];
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!validTypes.includes(file.type) && !validExts.includes(ext)) {
      return NextResponse.json({ error: 'Invalid file type. Please upload MP4, MOV, or WebM.' }, { status: 400 });
    }

    // Validate file size (max 50MB)
    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json({ error: 'File too large. Max 50MB.' }, { status: 400 });
    }

    const today = formatDate(new Date());
    const dateDir = ensureDirs(today);

    // Generate unique filename
    const fileExt = ext || file.name.split('.').pop() || 'mp4';
    const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${fileExt}`;
    const filePath = path.join(dateDir, uniqueName);

    // Save file
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    // Get duration
    const duration = getClipDuration(filePath);

    // Generate thumbnail
    const thumbName = uniqueName.replace(/\.\w+$/, '.jpg');
    const thumbPath = path.join(dateDir, thumbName);
    generateThumbnail(filePath, thumbPath);

    // Add to DB
    const clip = addClipToDb(today, uniqueName, caption, location, nickname, duration);
    // Update thumbnail path in DB
    const { getDb } = await import('@/lib/db');
    const db = getDb();
    db.prepare('UPDATE clips SET thumbnail = ? WHERE id = ?').run(thumbName, clip.id);

    return NextResponse.json({ success: true, clip: { ...clip, thumbnail: thumbName } });
  } catch (err) {
    console.error('Upload error:', err);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
