import { NextRequest, NextResponse } from 'next/server';
import { getMontage, getClipsForDate } from '@/lib/clips';
import { generateSocialMontage } from '@/lib/editor';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ date: string }> }
) {
  const { date } = await params;
  let montage = getMontage(date);
  
  // If no montage exists but clips do, try to generate
  if (!montage) {
    const clips = getClipsForDate(date);
    if (clips.length > 0) {
      const filename = await generateSocialMontage(date, clips);
      if (filename) {
        montage = getMontage(date);
      }
    }
  }

  if (!montage) {
    return NextResponse.json({ montage: null });
  }

  return NextResponse.json({ montage });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ date: string }> }
) {
  const { date } = await params;
  const clips = getClipsForDate(date);
  if (clips.length === 0) {
    return NextResponse.json({ error: 'No clips for this date' }, { status: 400 });
  }
  const filename = await generateSocialMontage(date, clips);
  if (!filename) {
    return NextResponse.json({ error: 'Failed to generate montage' }, { status: 500 });
  }
  const montage = getMontage(date);
  return NextResponse.json({ montage });
}
