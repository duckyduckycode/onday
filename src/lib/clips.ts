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
  // Delegate to the social-ready editor
  const { generateSocialMontage } = await import('./editor');
  return generateSocialMontage(date, clips);
}
