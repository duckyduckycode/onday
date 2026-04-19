import { NextResponse } from 'next/server';

export async function GET() {
  const checks: Record<string, string> = {
    status: 'ok',
    timestamp: new Date().toISOString(),
  };

  // Check ffmpeg
  try {
    const { execSync } = require('child_process');
    execSync('ffmpeg -version', { stdio: 'pipe', timeout: 5000 });
    checks.ffmpeg = 'ok';
  } catch {
    checks.ffmpeg = 'missing';
  }

  // Check Python beat generation
  const pythonPath = process.env.PYTHON_PATH || '/home/linuxbrew/.linuxbrew/bin/python3';
  try {
    const { execSync } = require('child_process');
    execSync(`${pythonPath} -c "import numpy, soundfile"`, { stdio: 'pipe', timeout: 5000 });
    checks.beatgen = 'ok';
  } catch {
    checks.beatgen = 'fallback (ffmpeg only)';
  }

  // Check canvas (text overlay)
  try {
    require('canvas');
    checks.canvas = 'ok';
  } catch {
    checks.canvas = 'missing';
  }

  const allOk = checks.ffmpeg === 'ok';
  return NextResponse.json(checks, { status: allOk ? 200 : 503 });
}
