import { NextRequest, NextResponse } from 'next/server';
import { addClipToDb, ensureDirs, generateThumbnail, getClipDuration, getClipsForDate, getMontage } from '@/lib/clips';
import { formatDate } from '@/lib/utils';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { execSync } from 'child_process';

// Allow large video uploads (up to 500MB)
export const maxDuration = 300; // 5 minute timeout for large uploads + processing
export const dynamic = 'force-dynamic';

// Simple rate limiting: max 10 uploads per IP per 5 minutes
const uploadCounts = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_MAX = 10;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = uploadCounts.get(ip);
  if (!entry || now > entry.resetAt) {
    uploadCounts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

// Sanitize filenames to prevent path traversal
function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').substring(0, 100);
}

export async function POST(request: NextRequest) {
  try {
    // Rate limit check
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
               request.headers.get('x-real-ip') || 'unknown';
    if (!checkRateLimit(ip)) {
      return NextResponse.json({ error: 'Too many uploads. Please wait a few minutes.' }, { status: 429 });
    }

    const formData = await request.formData();
    const file = formData.get('video') as File | null;
    const caption = (formData.get('caption') as string) || '';
    const location = (formData.get('location') as string) || '';
    const nickname = (formData.get('nickname') as string) || 'Anonymous';
    const trimStartStr = formData.get('trimStart') as string | null;
    const trimEndStr = formData.get('trimEnd') as string | null;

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

    // Validate file size (max 500MB)
    if (file.size > 500 * 1024 * 1024) {
      return NextResponse.json({ error: 'File too large. Max 500MB.' }, { status: 400 });
    }

    const today = formatDate(new Date());
    const dateDir = ensureDirs(today);

    // Generate unique filename
    const fileExt = ext || file.name.split('.').pop() || 'mp4';
    const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${sanitizeFilename(fileExt)}`;
    const filePath = path.join(dateDir, uniqueName);

    // Save file
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    // Server-side trim if trim params provided
    const trimStart = trimStartStr ? parseFloat(trimStartStr) : 0;
    const trimEnd = trimEndStr ? parseFloat(trimEndStr) : 0;
    const needsTrim = trimStartStr && trimEndStr && (trimStart > 0.5 || (trimEnd > 0 && trimEnd < getClipDuration(filePath) - 0.5));

    let finalDuration = getClipDuration(filePath);

    if (needsTrim) {
      const trimmedName = uniqueName.replace(/\.\w+$/, '_trimmed.mp4');
      const trimmedPath = path.join(dateDir, trimmedName);
      try {
        execSync(
          `ffmpeg -y -ss ${trimStart} -i "${filePath}" -to ${trimEnd} -c:v libx264 -preset fast -crf 20 -c:a aac -ar 44100 -ac 2 -movflags +faststart "${trimmedPath}"`,
          { stdio: 'pipe', timeout: 120000 }
        );
        // Replace original with trimmed
        fs.unlinkSync(filePath);
        fs.renameSync(trimmedPath, filePath);
        finalDuration = getClipDuration(filePath);
      } catch (e) {
        console.error('Trim failed, using original:', e);
      }
    }

    // Generate thumbnail from the (possibly trimmed) clip
    const thumbName = uniqueName.replace(/\.\w+$/, '.jpg');
    const thumbPath = path.join(dateDir, thumbName);
    generateThumbnail(filePath, thumbPath);

    // Add to DB
    const clip = addClipToDb(today, uniqueName, caption, location, nickname, finalDuration);
    // Update thumbnail path in DB
    const { getDb } = await import('@/lib/db');
    const db = getDb();
    db.prepare('UPDATE clips SET thumbnail = ? WHERE id = ?').run(thumbName, clip.id);

    // Regenerate the daily montage with the new clip included
    // Delete stale montage files + DB record so it rebuilds fresh
    const MONTAGES_DIR = path.join(process.cwd(), 'montages');
    const staleMontage = path.join(MONTAGES_DIR, `${today}.mp4`);
    const staleStory = path.join(MONTAGES_DIR, `${today}_story.mp4`);
    try { if (fs.existsSync(staleMontage)) fs.unlinkSync(staleMontage); } catch {}
    try { if (fs.existsSync(staleStory)) fs.unlinkSync(staleStory); } catch {}
    db.prepare('DELETE FROM montages WHERE date = ?').run(today);

    // Trigger montage generation in background (don't block the upload response)
    const clips = getClipsForDate(today);
    if (clips.length > 0) {
      // Run generation async — the user will see the new clip in the grid immediately,
      // and the montage will appear once generation finishes
      import('@/lib/editor').then(({ generateSocialMontage }) => {
        generateSocialMontage(today, clips).then(result => {
          console.log('Montage generation result:', result);
        }).catch(err => {
          console.error('Background montage generation failed:', err);
        });
      });
    }

    return NextResponse.json({ success: true, clip: { ...clip, thumbnail: thumbName }, montageRegenerating: true });
  } catch (err) {
    console.error('Upload error:', err);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
