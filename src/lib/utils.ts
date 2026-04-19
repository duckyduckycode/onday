import { getDb } from './db';

export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function formatDisplayDate(dateStr: string): string {
  const date = new Date(dateStr + 'T12:00:00');
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const date = new Date(dateStr + 'T12:00:00');
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function isToday(dateStr: string): boolean {
  return dateStr === formatDate(new Date());
}

export function getTimeAgo(dateStr: string): string {
  const date = new Date(dateStr + 'T12:00:00');
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
}

export function getStats() {
  const db = getDb();
  const totalClips = (db.prepare('SELECT COUNT(*) as c FROM clips').get() as any).c;
  const uniqueDays = (db.prepare('SELECT COUNT(DISTINCT date) as c FROM clips').get() as any).c;
  const uniqueNicknames = (db.prepare('SELECT COUNT(DISTINCT nickname) as c FROM clips').get() as any).c;
  return { totalClips, uniqueDays, uniqueNicknames };
}
