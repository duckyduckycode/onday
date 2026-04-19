import { getDb, Clip } from './db';
import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

const CLIPS_DIR = path.join(process.cwd(), 'clips');
const MONTAGES_DIR = path.join(process.cwd(), 'montages');

export function ensureDirs(date: string) {
  const dateDir = path.join(CLIPS_DIR, date);
  if (!fs.existsSync(dateDir)) fs.mkdirSync(dateDir, { recursive: true });
  if (!fs.existsSync(MONTAGES_DIR)) fs.mkdirSync(MONTAGES_DIR, { recursive: true });
  return dateDir;
}

export function addClipToDb(date: string, filename: string, caption: string, location: string, nickname: string, duration: number = 5.0): Clip {
  const db = getDb();
  const count = (db.prepare('SELECT COUNT(*) as c FROM clips WHERE date = ?').get(date) as any).c;
  const stmt = db.prepare(
    `INSERT INTO clips (date, filename, caption, location, nickname, duration, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const info = stmt.run(date, filename, caption, location, nickname, duration, count);
  return db.prepare('SELECT * FROM clips WHERE id = ?').get(info.lastInsertRowid) as Clip;
}

export function getClipsForDate(date: string): Clip[] {
  const db = getDb();
  return db.prepare('SELECT * FROM clips WHERE date = ? ORDER BY sort_order ASC, created_at ASC').all(date) as Clip[];
}

export function getMontage(date: string) {
  const db = getDb();
  return db.prepare('SELECT * FROM montages WHERE date = ?').get(date);
}

export function getDaysWithClips(): { date: string; clip_count: number }[] {
  const db = getDb();
  return db.prepare(`
    SELECT date, COUNT(*) as clip_count FROM clips GROUP BY date ORDER BY date DESC
  `).all() as { date: string; clip_count: number }[];
}

export function generateThumbnail(clipPath: string, outputPath: string): boolean {
  try {
    execSync(
      `ffmpeg -y -i "${clipPath}" -ss 00:00:01 -vframes 1 -q:v 4 "${outputPath}"`,
      { stdio: 'pipe', timeout: 10000 }
    );
    return fs.existsSync(outputPath);
  } catch {
    return false;
  }
}

export function getClipDuration(clipPath: string): number {
  try {
    const output = execSync(
      `ffprobe -v quiet -print_format json -show_format "${clipPath}"`,
      { encoding: 'utf-8', timeout: 10000 }
    );
    const info = JSON.parse(output);
    return parseFloat(info.format?.duration || '5.0');
  } catch {
    return 5.0;
  }
}

export async function generateMontage(date: string): Promise<string | null> {
  const clips = getClipsForDate(date);
  if (clips.length === 0) return null;

  const db = getDb();

  // Create concat list file
  const concatListPath = path.join(MONTAGES_DIR, `${date}_concat.txt`);
  const clipPaths = clips.map(clip => {
    const fullPath = path.join(CLIPS_DIR, date, clip.filename);
    return `file '${fullPath}'`;
  });
  fs.writeFileSync(concatListPath, clipPaths.join('\n'));

  const outputPath = path.join(MONTAGES_DIR, `${date}.mp4`);

  try {
    // Normalize all clips to same resolution/fps/codec, then concat
    const normalizedDir = path.join(MONTAGES_DIR, `${date}_normalized`);
    if (!fs.existsSync(normalizedDir)) fs.mkdirSync(normalizedDir, { recursive: true });

    // Normalize each clip
    for (let i = 0; i < clips.length; i++) {
      const inputPath = path.join(CLIPS_DIR, date, clips[i].filename);
      const normPath = path.join(normalizedDir, `clip_${i}.mp4`);
      execSync(
        `ffmpeg -y -i "${inputPath}" -vf "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:black" -r 30 -c:v libx264 -preset fast -crf 23 -c:a aac -ar 44100 -ac 2 -movflags +faststart "${normPath}"`,
        { stdio: 'pipe', timeout: 60000 }
      );
    }

    // Write normalized concat list
    const normConcatPath = path.join(MONTAGES_DIR, `${date}_norm_concat.txt`);
    const normPaths = clips.map((_, i) => `file '${path.join(normalizedDir, `clip_${i}.mp4`)}'`);
    fs.writeFileSync(normConcatPath, normPaths.join('\n'));

    // Concat
    execSync(
      `ffmpeg -y -f concat -safe 0 -i "${normConcatPath}" -c copy -movflags +faststart "${outputPath}"`,
      { stdio: 'pipe', timeout: 120000 }
    );

    // Get duration
    const duration = getClipDuration(outputPath);

    // Clean up normalized dir
    fs.rmSync(normalizedDir, { recursive: true, force: true });
    fs.rmSync(normConcatPath, { force: true });
    fs.rmSync(concatListPath, { force: true });

    // Update montage record
    db.prepare(`
      INSERT OR REPLACE INTO montages (date, filename, clip_count, duration, generated_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `).run(date, `${date}.mp4`, clips.length, duration);

    return `${date}.mp4`;
  } catch (err) {
    console.error('Montage generation failed:', err);
    // Clean up temp files
    try { fs.rmSync(path.join(MONTAGES_DIR, `${date}_normalized`), { recursive: true, force: true }); } catch {}
    try { fs.rmSync(concatListPath, { force: true }); } catch {}
    return null;
  }
}
