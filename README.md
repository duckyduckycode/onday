# OneDay — One Day on Earth

A collaborative time-lapse app where people record 5-second clips of their day, stitched into a single "one day on earth" montage.

## Concept

Every day is a compilation. Users submit 5-second video clips capturing a moment from their day. Clips get stitched together into a seamless daily montage — "One Day on Earth, April 18 2026". Browse past days, contribute to today's, feel the world's rhythm.

## Tech Stack

- **Next.js 15** + TypeScript + Tailwind CSS
- **Framer Motion** for animations
- **better-sqlite3** for clip metadata
- **FFmpeg** for video processing (thumbnails, normalization, concatenation)
- **File-based storage** for clips and montages

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Features

- **Home** — Today's compilation with auto-playing montage, big "Add Your Moment" button
- **Upload** — Simple drag-and-drop upload flow with preview, caption, and location tag
- **Daily Montage** — Grid of all clips for a day, play the full stitched video
- **Browse** — Calendar/archive to explore past days
- **Clip Cards** — Beautiful cards with thumbnail, location, time, caption

## API

| Endpoint | Method | Description |
|---|---|---|
| `/api/upload` | POST | Upload a video clip (form data: video, caption, location, nickname) |
| `/api/clips/[date]` | GET | Get all clips for a date |
| `/api/montage/[date]` | GET | Get/generate montage for a date |
| `/api/montage/[date]` | POST | Regenerate montage for a date |
| `/api/days` | GET | List all dates with clips |
| `/api/stats` | GET | Global stats |
| `/api/serve/clip/[id]` | GET | Serve raw clip video |
| `/api/serve/montage/[date]` | GET | Serve montage video |
| `/api/serve/thumb/[id]` | GET | Serve clip thumbnail |

## Design

Apple minimalistic + fun. Dark cozy theme (`#0a0a0b`), coral/peach accent (`#FF6B6B` → `#FF8A65`), generous spacing, rounded corners, glass effects, smooth spring animations.

## Data Storage

- Clips: `./clips/{date}/` — uploaded video files + thumbnails
- Montages: `./montages/{date}.mp4` — FFmpeg-concatenated daily videos
- Database: `./onday.db` — SQLite with clips and montages tables
