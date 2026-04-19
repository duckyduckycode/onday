import { NextResponse } from 'next/server';
import { getDaysWithClips } from '@/lib/clips';

export async function GET() {
  const days = getDaysWithClips();
  return NextResponse.json({ days });
}
