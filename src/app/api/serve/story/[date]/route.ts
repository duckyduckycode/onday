import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ date: string }> }
) {
  const { date } = await params;

  // Prevent path traversal
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Invalid date format' }, { status: 400 });
  }

  const storyFile = path.join(process.cwd(), 'montages', `${date}_story.mp4`);

  if (!fs.existsSync(storyFile)) {
    return NextResponse.json({ error: 'Story version not found' }, { status: 404 });
  }

  const stat = fs.statSync(storyFile);
  const etag = `"${stat.mtimeMs.toString(36)}"`;
  const ifNoneMatch = request.headers.get('if-none-match');
  if (ifNoneMatch === etag) {
    return new NextResponse(null, { status: 304, headers: { 'ETag': etag } });
  }

  const fileSize = stat.size;
  const rangeHeader = request.headers.get('range');

  if (rangeHeader) {
    const parts = rangeHeader.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = end - start + 1;

    const fileHandle = fs.openSync(storyFile, 'r');
    const buffer = Buffer.alloc(chunkSize);
    fs.readSync(fileHandle, buffer, 0, chunkSize, start);
    fs.closeSync(fileHandle);

    return new NextResponse(buffer, {
      status: 206,
      headers: {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize.toString(),
        'Content-Type': 'video/mp4',
        'ETag': etag,
        'Cache-Control': 'no-cache',
      },
    });
  }

  const fileBuffer = fs.readFileSync(storyFile);
  return new NextResponse(fileBuffer, {
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': fileSize.toString(),
      'Content-Range': `bytes 0-${fileSize - 1}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'ETag': etag,
      'Cache-Control': 'no-cache',
    },
  });
}
