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
  // Create a transparent PNG at video resolution for overlay
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  // Fully transparent background
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  const fontFamily = hasFont ? 'CustomRegular' : 'sans-serif';
  const fontFamilyBold = hasFont ? 'CustomBold' : 'sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Position at bottom-left
  const baseY = HEIGHT - 90;

  if (location) {
    ctx.font = `bold 32px ${fontFamilyBold}`;
    const locWidth = ctx.measureText(location).width;

    // Background pill with stronger opacity + blur effect
    const pillX = 24;
    const pillY = baseY - 12;
    const pillW = locWidth + 36;
    const pillH = 50;
    // Double pill: outer glow + inner dark
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    roundRect(ctx, pillX - 2, pillY - 2, pillW + 4, pillH + 4, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    roundRect(ctx, pillX, pillY, pillW, pillH, 12);
    ctx.fill();

    // Text shadow for extra readability on bright backgrounds
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;

    // Location text — fully opaque white for readability
    ctx.fillStyle = 'rgba(255, 255, 255, 1.0)';
    ctx.fillText(location, 42, pillY + 10);

    // Nickname below
    if (nickname) {
      ctx.font = `20px ${fontFamily}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.fillText(`by ${nickname}`, 42, pillY + pillH + 6);
    }

    // Reset shadow
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  } else if (nickname) {
    ctx.font = `22px ${fontFamily}`;
    const nickWidth = ctx.measureText(`by ${nickname}`).width;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    roundRect(ctx, 22, baseY - 12, nickWidth + 32, 40, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    roundRect(ctx, 24, baseY - 10, nickWidth + 28, 36, 8);
    ctx.fill();

    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 1;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillText(`by ${nickname}`, 38, baseY - 2);

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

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
