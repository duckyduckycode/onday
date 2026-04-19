import { NextRequest, NextResponse } from 'next/server';
import { getMontage, generateMontage, getClipsForDate } from '@/lib/clips';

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
      const filename = await generateMontage(date);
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
  const filename = await generateMontage(date);
  if (!filename) {
    return NextResponse.json({ error: 'Failed to generate montage' }, { status: 500 });
  }
  const montage = getMontage(date);
  return NextResponse.json({ montage });
}
