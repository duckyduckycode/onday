import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  // Generate a simple SVG OG image
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0a0a0b"/>
          <stop offset="100%" stop-color="#1a1a1e"/>
        </linearGradient>
        <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#FF6B6B"/>
          <stop offset="100%" stop-color="#FF8A65"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="630" fill="url(#bg)"/>
      
      <!-- Subtle circles -->
      <circle cx="200" cy="150" r="300" fill="#FF6B6B" opacity="0.03"/>
      <circle cx="1000" cy="480" r="350" fill="#FF8A65" opacity="0.03"/>
      
      <!-- Icon -->
      <circle cx="600" cy="220" r="50" fill="none" stroke="url(#accent)" stroke-width="4"/>
      <circle cx="600" cy="220" r="16" fill="url(#accent)"/>
      
      <!-- Title -->
      <text x="600" y="340" text-anchor="middle" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="72" font-weight="700" opacity="0.95">One Day on Earth</text>
      
      <!-- Subtitle -->
      <text x="600" y="400" text-anchor="middle" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="28" opacity="0.4">Capture a moment. Stitch the world together.</text>
      
      <!-- Bottom line -->
      <rect x="450" y="460" width="300" height="3" rx="1.5" fill="url(#accent)" opacity="0.5"/>
      
      <!-- URL -->
      <text x="600" y="510" text-anchor="middle" fill="white" font-family="system-ui, -apple-system, sans-serif" font-size="20" opacity="0.25">oneday.earth</text>
    </svg>
  `;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
