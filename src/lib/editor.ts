import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import { getDb } from './db';
import { generateIntroImage, generateOutroImage, generateCaptionImage } from './overlay';

const CLIPS_DIR = path.join(process.cwd(), 'clips');
const MONTAGES_DIR = path.join(process.cwd(), 'montages');
const MUSIC_DIR = path.join(process.cwd(), 'music');

const MAX_CLIP_SECONDS = 60;
const MAX_MONTAGE_SECONDS = 60; // Short-form video cap
const DEFAULT_BPM = 110;

// Generate lo-fi beat track using Python (numpy/scipy/soundfile)
// Falls back to ffmpeg sine-based beat if Python unavailable
function generateBeatTrack(outputPath: string, duration: number, bpm: number, dateStr?: string): { success: boolean; bpm: number } {
  const pythonPath = process.env.PYTHON_PATH || '/home/linuxbrew/.linuxbrew/bin/python3';
  const scriptPath = path.join(process.cwd(), 'scripts', 'gen_beat.py');
  try {
    const wavPath = outputPath.replace(/\.m4a$/, '.wav');
    const dateArg = dateStr ? ` "${dateStr}"` : '';
    execSync(
      `${pythonPath} ${scriptPath} ${duration.toFixed(1)} "${wavPath}"${dateArg}`,
      { stdio: 'pipe', timeout: 120000 }
    );

    if (!fs.existsSync(wavPath) || fs.statSync(wavPath).size < 1000) {
      console.error('Python beat generation produced no output, falling back to ffmpeg');
      const ok = generateBeatTrackFallback(outputPath, duration, bpm);
      return { success: ok, bpm };
    }

    // Read BPM from sidecar file (the style rotation may change BPM)
    const bpmPath = wavPath.replace(/\.wav$/, '.bpm');
    let styleBpm = bpm;
    try {
      if (fs.existsSync(bpmPath)) {
        styleBpm = parseInt(fs.readFileSync(bpmPath, 'utf8').trim(), 10);
        if (isNaN(styleBpm) || styleBpm < 60 || styleBpm > 200) styleBpm = bpm;
        try { fs.unlinkSync(bpmPath); } catch {}
      }
    } catch {}

    // Convert WAV to M4A
    execSync(
      `ffmpeg -y -i "${wavPath}" -c:a aac -b:a 192k -ar 44100 -ac 2 -movflags +faststart "${outputPath}"`,
      { stdio: 'pipe', timeout: 30000 }
    );

    try { fs.unlinkSync(wavPath); } catch {}
    return { success: fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000, bpm: styleBpm };
  } catch (err) {
    console.error('Python beat generation failed, falling back to ffmpeg:', err);
    const ok = generateBeatTrackFallback(outputPath, duration, bpm);
    return { success: ok, bpm };
  }
}

// Fallback: simple ffmpeg-generated beat (basic but always works)
function generateBeatTrackFallback(outputPath: string, duration: number, bpm: number): boolean {
  try {
    const beatSec = 60 / bpm;
    const beatFreq = 110; // A2 — simple kick tone
    execSync(
      `ffmpeg -y -f lavfi -i "sine=frequency=${beatFreq}:duration=${duration}" ` +
      `-af "afade=t=in:st=0:d=1,afade=t=out:st=${Math.max(0, duration - 2)}:d=2,` +
      `volume=0.5,lowpass=f=200" ` +
      `-c:a aac -b:a 128k -ar 44100 -ac 2 -movflags +faststart "${outputPath}"`,
      { stdio: 'pipe', timeout: 60000 }
    );
    return fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000;
  } catch (err) {
    console.error('Fallback beat generation also failed:', err);
    return false;
  }
}

// Find user-provided music
function findMusicTrack(): string | null {
  if (!fs.existsSync(MUSIC_DIR)) return null;
  const files = fs.readdirSync(MUSIC_DIR).filter(f =>
    f.endsWith('.mp3') || f.endsWith('.wav') || f.endsWith('.m4a') || f.endsWith('.aac')
  );
  return files.length > 0 ? path.join(MUSIC_DIR, files[0]) : null;
}

function getClipDuration(clipPath: string): number {
  try {
    const output = execSync(
      `ffprobe -v quiet -print_format json -show_format "${clipPath}"`,
      { encoding: 'utf-8', timeout: 10000 }
    );
    const info = JSON.parse(output);
    return parseFloat(info.format?.duration || '5.0');
  } catch {
    return 5.0;
  }
}

// Create a video from a static image with fade effects
function imageToVideo(imagePath: string, outputPath: string, duration: number, fadeIn: number, fadeOut: number): boolean {
  try {
    execSync(
      `ffmpeg -y -loop 1 -i "${imagePath}" -f lavfi -i "anullsrc=r=44100:cl=stereo" -t ${duration} ` +
      `-vf "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p,fade=t=in:st=0:d=${fadeIn},fade=t=out:st=${Math.max(0, duration - fadeOut)}:d=${fadeOut}" ` +
      `-c:v libx264 -preset medium -crf 20 -r 30 -c:a aac -b:a 192k -ar 44100 -ac 2 -movflags +faststart "${outputPath}"`,
      { stdio: 'pipe', timeout: 30000 }
    );
    return fs.existsSync(outputPath);
  } catch (err) {
    console.error('Image-to-video failed:', err);
    return false;
  }
}

// Main montage generation
export async function generateSocialMontage(date: string, clips: any[]): Promise<string | null> {
  if (clips.length === 0) return null;

  const db = getDb();
  const workDir = path.join(MONTAGES_DIR, `${date}_work`);
  if (!fs.existsSync(workDir)) fs.mkdirSync(workDir, { recursive: true });

  const outputPath = path.join(MONTAGES_DIR, `${date}.mp4`);
  const storyPath = path.join(MONTAGES_DIR, `${date}_story.mp4`);

  let bpm = DEFAULT_BPM;
  let beatSec = 60 / bpm;

  try {
    // 1. Normalize clips with fade transitions, trim to beat grid, preserve audio
    const normalizedDir = path.join(workDir, 'normalized');
    if (!fs.existsSync(normalizedDir)) fs.mkdirSync(normalizedDir, { recursive: true });

    // First pass: calculate all snapped durations
    const introDur = 2.5;
    const outroDur = 2.0;
    const overhead = introDur + outroDur;
    const availableTime = MAX_MONTAGE_SECONDS - overhead;

    const clipDurations: number[] = [];
    for (let i = 0; i < clips.length; i++) {
      const inputPath = path.join(CLIPS_DIR, date, clips[i].filename);
      if (!fs.existsSync(inputPath)) continue;
      const rawDuration = getClipDuration(inputPath);
      const cappedDuration = Math.min(rawDuration, MAX_CLIP_SECONDS);
      const numBeats = Math.max(1, Math.round(cappedDuration / beatSec));
      clipDurations.push(numBeats * beatSec);
    }

    const totalSnapped = clipDurations.reduce((a, b) => a + b, 0);
    // If total exceeds available time, proportionally trim all clips
    let targetDurations = clipDurations;
    if (totalSnapped > availableTime && availableTime > 0) {
      const minBeats = 3; // Minimum 3 beats per clip (~1.6s at 110 BPM)
      const minDur = minBeats * beatSec;

      // First pass: proportional trim
      const ratio = availableTime / totalSnapped;
      targetDurations = clipDurations.map(d => {
        const trimmed = d * ratio;
        const beats = Math.max(minBeats, Math.round(trimmed / beatSec));
        return beats * beatSec;
      });

      // Second pass: adjust to fit exactly
      let currentTotal = targetDurations.reduce((a, b) => a + b, 0);
      while (currentTotal > availableTime + 0.5) {
        // Find the longest clip and trim it by 1 beat
        const maxIdx = targetDurations.indexOf(Math.max(...targetDurations));
        const currentBeats = Math.round(targetDurations[maxIdx] / beatSec);
        if (currentBeats <= minBeats) break; // Can't trim further
        targetDurations[maxIdx] = (currentBeats - 1) * beatSec;
        currentTotal = targetDurations.reduce((a, b) => a + b, 0);
      }
      console.log(`Montage duration capped: totalSnapped=${totalSnapped.toFixed(1)}s -> available=${availableTime.toFixed(1)}s, targetDurations=`, targetDurations.map(d => d.toFixed(1)));
    }

    let clipIdx = 0;
    for (let i = 0; i < clips.length; i++) {
      const inputPath = path.join(CLIPS_DIR, date, clips[i].filename);
      if (!fs.existsSync(inputPath)) continue;

      const snappedDuration = targetDurations[clipIdx++];
      const rawDuration = getClipDuration(inputPath);

      const normPath = path.join(normalizedDir, `clip_${String(i).padStart(3, '0')}.mp4`);

      // Normalize: scale+pad first, then overlay, then fade+eq (overlay must come before
      // fade/eq because those filters strip alpha channel, breaking overlay compositing)
      const baseFilter = `scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=black`;

      const fadeIn = i === 0 ? 0 : 0.3;
      const fadeOut = 0.3;
      const fadeOutStart = Math.max(0, snappedDuration - fadeOut);
      // Note: fade=t=in:st=0:d=0 is NOT a no-op in ffmpeg — it causes a gradual
      // fade-in from black. For the first clip, omit fade-in entirely.
      const fadeInFilter = fadeIn > 0 ? `fade=t=in:st=0:d=${fadeIn},` : '';
      const postFilter = `${fadeInFilter}fade=t=out:st=${fadeOutStart}:d=${fadeOut},eq=brightness='0.06*exp(-12*mod(t\,${beatSec.toFixed(3)}))':contrast=1.05`;

      // Overlay captions via PNG (canvas-generated, no drawtext needed)
      const clip = clips[i];
      const captionPng = path.join(workDir, `caption_${i}.png`);
      const hasCaption = !!(clip.location || clip.nickname);
      if (hasCaption) {
        try {
          generateCaptionImage(clip.location || null, clip.nickname || null, captionPng);
        } catch (err) {
          console.error(`Caption image generation failed for clip ${i}:`, err);
        }
      }

      const afadeIn = i === 0 ? 0 : 0.3;
      const afadeOutStart = Math.max(0, snappedDuration - 0.3);
      let afilter = `afade=t=in:st=0:d=${afadeIn},afade=t=out:st=${afadeOutStart}:d=0.3`;

      let inputArgs = '';
      if (rawDuration > snappedDuration + 0.5) {
        const trimStart = Math.max(0, rawDuration - snappedDuration);
        inputArgs = `-ss ${trimStart.toFixed(3)} -t ${snappedDuration.toFixed(3)}`;
      }

      // Build ffmpeg command — use overlay filter for caption PNGs
      // Note: We do NOT apply fade to the caption overlay input because
      // ffmpeg's fade=alpha=1 on a static image breaks overlay compositing.
      // The video's own fade-in/out already fades the caption since overlay
      // happens before fade in the filter chain.
      if (hasCaption && fs.existsSync(captionPng)) {
        execSync(
          `ffmpeg -y ${inputArgs} -i "${inputPath}" -i "${captionPng}" ` +
          `-filter_complex "[0:v]${baseFilter}[vid_scaled];[1:v]format=rgba[cap];[vid_scaled][cap]overlay=0:0[vid_cap];[vid_cap]${postFilter}[vid];[0:a]${afilter}[aud]" ` +
          `-map "[vid]" -map "[aud]" -r 30 -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 192k -ar 44100 -ac 2 -movflags +faststart "${normPath}"`,
          { stdio: 'pipe', timeout: 180000 }
        );
      } else {
        execSync(
          `ffmpeg -y ${inputArgs} -i "${inputPath}" ` +
          `-vf "${baseFilter},${postFilter}" -af "${afilter}" ` +
          `-r 30 -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 192k -ar 44100 -ac 2 -movflags +faststart "${normPath}"`,
          { stdio: 'pipe', timeout: 180000 }
        );
      }
    }

    // 2. Concat clips with beat-synced xfade transitions
    const normPathsList: string[] = [];
    for (let i = 0; i < clips.length; i++) {
      const normPath = path.join(normalizedDir, `clip_${String(i).padStart(3, '0')}.mp4`);
      if (fs.existsSync(normPath)) {
        normPathsList.push(normPath);
      }
    }

    let rawConcatPath: string;
    if (normPathsList.length <= 1) {
      // Single clip or no clips — just use as-is
      rawConcatPath = normPathsList[0] || path.join(workDir, 'raw_concat.mp4');
      if (normPathsList.length === 0) return null;
    } else {
      // Use xfade for cool transitions between clips
      // Transition styles cycle through: slideleft, slidedown, circleopen, dissolve, fadeblack
      const transitions = ['slideleft', 'slidedown', 'circleopen', 'dissolve', 'fadeblack'];
      const xfadeDur = 0.3; // 300ms crossfade

      // Build complex xfade filter chain
      let filterParts: string[] = [];
      let inputs = normPathsList.map((_, idx) => `-i "${normPathsList[idx]}"`).join(' ');

      // First pair
      filterParts.push(`[0:v][1:v]xfade=transition=${transitions[0]}:duration=${xfadeDur}:offset=${Math.max(0, getClipDuration(normPathsList[0]) - xfadeDur)}[v01]`);

      let cumulativeOffset = getClipDuration(normPathsList[0]) + getClipDuration(normPathsList[1]) - xfadeDur;
      let lastLabel = 'v01';

      for (let i = 2; i < normPathsList.length; i++) {
        const prevDur = getClipDuration(normPathsList[i - 1]);
        const offset = cumulativeOffset - xfadeDur;
        const nextLabel = `v${String(i).padStart(2, '0')}`;
        const transIdx = (i - 1) % transitions.length;
        filterParts.push(`[${lastLabel}][${i}:v]xfade=transition=${transitions[transIdx]}:duration=${xfadeDur}:offset=${offset.toFixed(3)}[${nextLabel}]`);
        cumulativeOffset += prevDur - xfadeDur;
        lastLabel = nextLabel;
      }

      // Build xfade audio chain similarly
      let audioParts: string[] = [];
      audioParts.push(`[0:a][1:a]acrossfade=d=${xfadeDur}:c1=tri:c2=tri[a01]`);
      let lastALabel = 'a01';
      cumulativeOffset = getClipDuration(normPathsList[0]) + getClipDuration(normPathsList[1]) - xfadeDur;

      for (let i = 2; i < normPathsList.length; i++) {
        const nextALabel = `a${String(i).padStart(2, '0')}`;
        audioParts.push(`[${lastALabel}][${i}:a]acrossfade=d=${xfadeDur}:c1=tri:c2=tri[${nextALabel}]`);
        lastALabel = nextALabel;
      }

      rawConcatPath = path.join(workDir, 'raw_concat.mp4');
      const filterComplex = filterParts.join(';') + ';' + audioParts.join(';');

      try {
        execSync(
          `ffmpeg -y ${inputs} ` +
          `-filter_complex "${filterComplex}" ` +
          `-map "[${lastLabel}]" -map "[${lastALabel}]" ` +
          `-c:v libx264 -preset medium -crf 20 -r 30 ` +
          `-c:a aac -ar 44100 -ac 2 -b:a 192k ` +
          `-movflags +faststart "${rawConcatPath}"`,
          { stdio: 'pipe', timeout: 300000 }
        );
      } catch (err) {
        // xfade can fail with mismatched formats — fallback to simple concat
        console.error('xfade failed, falling back to concat:', err);
        const concatListPath = path.join(workDir, 'concat.txt');
        fs.writeFileSync(concatListPath, normPathsList.map(p => `file '${p}'`).join('\n'));
        execSync(
          `ffmpeg -y -f concat -safe 0 -i "${concatListPath}" -c:v copy -c:a aac -b:a 192k -ar 44100 -ac 2 -movflags +faststart "${rawConcatPath}"`,
          { stdio: 'pipe', timeout: 120000 }
        );
      }
    }

    const totalDuration = getClipDuration(rawConcatPath);

    // 3. Generate intro (PNG → video with fade)
    const introPath = path.join(workDir, 'intro.mp4');
    const introPng = path.join(workDir, 'intro.png');
    const dateObj = new Date(date + 'T12:00:00');
    const dateLabel = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    generateIntroImage(date, clips.length, introPng);
    imageToVideo(introPng, introPath, introDur, 0.8, 0.7);

    // 4. Generate outro (PNG → video with fade)
    const outroPath = path.join(workDir, 'outro.mp4');
    const outroPng = path.join(workDir, 'outro.png');
    generateOutroImage(outroPng);
    imageToVideo(outroPng, outroPath, outroDur, 0.6, 0.6);

    // 5. Concat intro + clips + outro
    const fullConcatPath = path.join(workDir, 'full_concat.txt');
    const clipFileList = normPathsList.map(p => `file '${p}'`);
    const fullPaths = [
      `file '${introPath}'`,
      ...clipFileList,
      `file '${outroPath}'`,
    ];
    fs.writeFileSync(fullConcatPath, fullPaths.join('\n'));

    const fullVideoPath = path.join(workDir, 'full_video.mp4');
    execSync(
      `ffmpeg -y -f concat -safe 0 -i "${fullConcatPath}" -c:v copy -c:a aac -b:a 192k -ar 44100 -ac 2 -movflags +faststart "${fullVideoPath}"`,
      { stdio: 'pipe', timeout: 120000 }
    );

    const fullDuration = getClipDuration(fullVideoPath);

    // 6. Background music
    const musicPath = path.join(workDir, 'bg_music.m4a');
    let hasMusic = false;

    const userMusic = findMusicTrack();
    if (userMusic) {
      try {
        execSync(
          `ffmpeg -y -stream_loop -1 -i "${userMusic}" -t ${fullDuration} -af "afade=t=in:st=0:d=2,afade=t=out:st=${Math.max(0, fullDuration - 3)}:d=3" -ar 44100 -ac 2 -c:a aac -b:a 128k "${musicPath}"`,
          { stdio: 'pipe', timeout: 60000 }
        );
        hasMusic = fs.existsSync(musicPath) && fs.statSync(musicPath).size > 1000;
      } catch { hasMusic = false; }
    }

    if (!hasMusic) {
      const beatResult = generateBeatTrack(musicPath, fullDuration, bpm, date);
      hasMusic = beatResult.success;
      if (beatResult.bpm !== bpm) {
        bpm = beatResult.bpm;
        beatSec = 60 / bpm;
      }
    }

    // Ensure music file duration matches video
    if (hasMusic) {
      const musicDur = getClipDuration(musicPath);
      if (musicDur > fullDuration + 1) {
        // Trim music to match video duration
        const trimmedMusic = musicPath.replace(/\.m4a$/, '_trimmed.m4a');
        try {
          execSync(
            `ffmpeg -y -i "${musicPath}" -t ${fullDuration} -c:a aac -b:a 192k "${trimmedMusic}"`,
            { stdio: 'pipe', timeout: 60000 }
          );
          fs.renameSync(trimmedMusic, musicPath);
        } catch { /* use original */ }
      }
    }

    // 7. Mix video + original audio + music
    if (hasMusic) {
      // Boost quiet clip audio (+6dB, volume=2) so ambient sound is present,
      // keep beat track at full volume so music is clearly audible
      execSync(
        `ffmpeg -y -i "${fullVideoPath}" -i "${musicPath}" ` +
        `-filter_complex "[0:a]volume=2.0[orig];[1:a]volume=1.0[bg];[orig][bg]amix=inputs=2:duration=shortest:dropout_transition=3:normalize=0[out]" ` +
        `-map 0:v -map "[out]" -shortest -c:v copy -c:a aac -ar 44100 -ac 2 -b:a 192k -movflags +faststart "${outputPath}"`,
        { stdio: 'pipe', timeout: 120000 }
      );
    } else {
      fs.cpSync(fullVideoPath, outputPath);
    }

    // 8. 9:16 story version — crop to fill screen (no black bars)
    // Scale height to 1280, then crop width to 720 centered
    execSync(
      `ffmpeg -y -i "${outputPath}" ` +
      `-vf "scale=-2:1280,crop=720:1280:(iw-720)/2:0" ` +
      `-c:v libx264 -preset medium -crf 20 -c:a copy -movflags +faststart "${storyPath}"`,
      { stdio: 'pipe', timeout: 120000 }
    );

    // 9. Clean up
    fs.rmSync(workDir, { recursive: true, force: true });

    // Update DB
    const finalDuration = getClipDuration(outputPath);
    db.prepare(`
      INSERT OR REPLACE INTO montages (date, filename, clip_count, duration, generated_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `).run(date, `${date}.mp4`, clips.length, finalDuration);

    return `${date}.mp4`;
  } catch (err) {
    console.error('Social montage generation failed:', err);
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    return null;
  }
}
