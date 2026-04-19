import Database from 'better-sqlite3';
import path from 'path';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'onday.db');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initDb(db);
  }
  return db;
}

function initDb(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      filename TEXT NOT NULL,
      caption TEXT DEFAULT '',
      location TEXT DEFAULT '',
      nickname TEXT NOT NULL,
      duration REAL DEFAULT 5.0,
      thumbnail TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      sort_order INTEGER DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_clips_date ON clips(date);

    CREATE TABLE IF NOT EXISTS montages (
      date TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      clip_count INTEGER DEFAULT 0,
      duration REAL DEFAULT 0,
      generated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS day_stats (
      date TEXT PRIMARY KEY,
      clip_count INTEGER DEFAULT 0,
      unique_contributors INTEGER DEFAULT 0
    );
  `);
}

export interface Clip {
  id: number;
  date: string;
  filename: string;
  caption: string;
  location: string;
  nickname: string;
  duration: number;
  thumbnail: string;
  created_at: string;
  sort_order: number;
}

export interface Montage {
  date: string;
  filename: string;
  clip_count: number;
  duration: number;
  generated_at: string;
}
