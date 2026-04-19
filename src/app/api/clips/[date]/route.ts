import { NextRequest, NextResponse } from 'next/server';
import { getClipsForDate } from '@/lib/clips';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ date: string }> }
) {
  const { date } = await params;
  const clips = getClipsForDate(date);
  return NextResponse.json({ clips });
}
