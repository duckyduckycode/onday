import { createCanvas, registerFont } from 'canvas';
import path from 'path';
import fs from 'fs';

const WIDTH = 1280;
const HEIGHT = 720;

// Try to register a nice font, fall back to default
function tryRegisterFont() {
  const fontPaths = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/TTF/DejaVuSans.ttf',
    '/usr/share/fonts/google-noto/NotoSans-Bold.ttf',
    '/usr/share/fonts/google-noto/NotoSans-Regular.ttf',
  ];
  for (const fp of fontPaths) {
    if (fs.existsSync(fp)) {
      try {
        registerFont(fp, { family: fp.includes('Bold') ? 'CustomBold' : 'CustomRegular' });
        return true;
      } catch {}
    }
  }
  return false;
}

const hasFont = tryRegisterFont();

/**
 * Generate a PNG image with text overlaid on a dark background.
 * Used as intro/outro frames and caption overlays since ffmpeg drawtext
 * is not available on all builds.
 */
export function generateIntroImage(date: string, clipCount: number, outputPath: string): boolean {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#0a0a0b';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle gradient glow
  const gradient = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2 - 50, 0, WIDTH / 2, HEIGHT / 2, 400);
  gradient.addColorStop(0, 'rgba(255, 107, 107, 0.08)');
  gradient.addColorStop(1, 'rgba(255, 107, 107, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // "One Day on Earth" title
  const fontFamily = hasFont ? 'CustomBold' : 'sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `bold 52px ${fontFamily}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText('One Day on Earth', WIDTH / 2, HEIGHT / 2 - 30);

  // Date
  const dateObj = new Date(date + 'T12:00:00');
  const dateLabel = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  ctx.font = `24px ${hasFont ? 'CustomRegular' : 'sans-serif'}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillText(dateLabel, WIDTH / 2, HEIGHT / 2 + 35);

  // Clip count
  ctx.font = `18px ${hasFont ? 'CustomRegular' : 'sans-serif'}`;
  ctx.fillStyle = 'rgba(255, 107, 107, 0.7)';
  ctx.fillText(`${clipCount} moment${clipCount !== 1 ? 's' : ''}`, WIDTH / 2, HEIGHT / 2 + 72);

  // Save
  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(outputPath, buffer);
  return true;
}

export function generateOutroImage(outputPath: string): boolean {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#0a0a0b';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle gradient
  const gradient = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 0, WIDTH / 2, HEIGHT / 2, 300);
  gradient.addColorStop(0, 'rgba(255, 107, 107, 0.05)');
  gradient.addColorStop(1, 'rgba(255, 107, 107, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const fontFamily = hasFont ? 'CustomBold' : 'sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // "oneday.earth"
  ctx.font = `bold 36px ${fontFamily}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('oneday.earth', WIDTH / 2, HEIGHT / 2 - 15);

  // "Add your moment"
  ctx.font = `18px ${hasFont ? 'CustomRegular' : 'sans-serif'}`;
  ctx.fillStyle = 'rgba(255, 107, 107, 0.7)';
  ctx.fillText('Add your moment', WIDTH / 2, HEIGHT / 2 + 30);

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(outputPath, buffer);
  return true;
}

export function generateCaptionImage(location: string | null, nickname: string | null, outputPath: string): boolean {
  // Show "Anonymous" when no nickname provided
  const displayName = nickname || 'Anonymous';

  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  const fontFamily = hasFont ? 'CustomRegular' : 'sans-serif';
  const fontFamilyBold = hasFont ? 'CustomBold' : 'sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Draw a solid gradient bar at the bottom for guaranteed contrast
  const barH = location ? 90 : 60;
  const barY = HEIGHT - barH;
  const gradient = ctx.createLinearGradient(0, barY, 0, HEIGHT);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(0.15, 'rgba(0, 0, 0, 0.5)');
  gradient.addColorStop(0.4, 'rgba(0, 0, 0, 0.8)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.9)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, barY, WIDTH, barH);

  // Text position: 24px from left, near bottom of bar
  const textX = 28;

  // Strong drop shadow for all text
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  if (location) {
    // Location: large bold text
    ctx.font = `bold 36px ${fontFamilyBold}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(location, textX, HEIGHT - (nickname ? 72 : 52));

    // Nickname below location
    if (displayName) {
      ctx.font = `24px ${fontFamily}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillText(`by ${displayName}`, textX, HEIGHT - 38);
    }
  } else {
    // Nickname only (including "Anonymous")
    ctx.font = `bold 28px ${fontFamilyBold}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`by ${displayName}`, textX, HEIGHT - 46);
  }

  // Reset shadow
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(outputPath, buffer);
  return true;
}

function roundRect(ctx: any, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ─── 9:16 (portrait/story) versions ───
const STORY_W = 720;
const STORY_H = 1280;

export function generateIntroImage9x16(date: string, clipCount: number, outputPath: string): boolean {
  const canvas = createCanvas(STORY_W, STORY_H);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#0a0a0b';
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // Subtle gradient glow
  const gradient = ctx.createRadialGradient(STORY_W / 2, STORY_H / 2 - 80, 0, STORY_W / 2, STORY_H / 2, 500);
  gradient.addColorStop(0, 'rgba(255, 107, 107, 0.08)');
  gradient.addColorStop(1, 'rgba(255, 107, 107, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  const fontFamily = hasFont ? 'CustomBold' : 'sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // "One Day on Earth" title
  ctx.font = `bold 44px ${fontFamily}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillText('One Day on Earth', STORY_W / 2, STORY_H / 2 - 50);

  // Date
  const dateObj = new Date(date + 'T12:00:00');
  const dateLabel = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  ctx.font = `20px ${hasFont ? 'CustomRegular' : 'sans-serif'}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillText(dateLabel, STORY_W / 2, STORY_H / 2 + 20);

  // Clip count
  ctx.font = `16px ${hasFont ? 'CustomRegular' : 'sans-serif'}`;
  ctx.fillStyle = 'rgba(255, 107, 107, 0.7)';
  ctx.fillText(`${clipCount} moment${clipCount !== 1 ? 's' : ''}`, STORY_W / 2, STORY_H / 2 + 55);

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(outputPath, buffer);
  return true;
}

export function generateOutroImage9x16(outputPath: string): boolean {
  const canvas = createCanvas(STORY_W, STORY_H);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#0a0a0b';
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // Subtle gradient
  const gradient = ctx.createRadialGradient(STORY_W / 2, STORY_H / 2, 0, STORY_W / 2, STORY_H / 2, 400);
  gradient.addColorStop(0, 'rgba(255, 107, 107, 0.05)');
  gradient.addColorStop(1, 'rgba(255, 107, 107, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  const fontFamily = hasFont ? 'CustomBold' : 'sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `bold 30px ${fontFamily}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('oneday.earth', STORY_W / 2, STORY_H / 2 - 15);

  ctx.font = `16px ${hasFont ? 'CustomRegular' : 'sans-serif'}`;
  ctx.fillStyle = 'rgba(255, 107, 107, 0.7)';
  ctx.fillText('Add your moment', STORY_W / 2, STORY_H / 2 + 30);

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(outputPath, buffer);
  return true;
}

export function generateCaptionImage9x16(location: string | null, nickname: string | null, outputPath: string): boolean {
  const displayName = nickname || 'Anonymous';

  const canvas = createCanvas(STORY_W, STORY_H);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, STORY_W, STORY_H);

  const fontFamily = hasFont ? 'CustomRegular' : 'sans-serif';
  const fontFamilyBold = hasFont ? 'CustomBold' : 'sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Gradient bar at bottom
  const barH = location ? 100 : 70;
  const barY = STORY_H - barH;
  const gradient = ctx.createLinearGradient(0, barY, 0, STORY_H);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(0.15, 'rgba(0, 0, 0, 0.5)');
  gradient.addColorStop(0.4, 'rgba(0, 0, 0, 0.8)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.9)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, barY, STORY_W, barH);

  const textX = 20;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;

  if (location) {
    ctx.font = `bold 28px ${fontFamilyBold}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(location, textX, STORY_H - (displayName ? 80 : 56));

    if (displayName) {
      ctx.font = `18px ${fontFamily}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillText(`by ${displayName}`, textX, STORY_H - 42);
    }
  } else {
    ctx.font = `bold 22px ${fontFamilyBold}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`by ${displayName}`, textX, STORY_H - 52);
  }

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(outputPath, buffer);
  return true;
}
