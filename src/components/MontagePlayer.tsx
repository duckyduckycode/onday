'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useRef, useEffect, useCallback } from 'react';

function formatTime(seconds: number): string {
  if (!seconds || !isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function MontagePlayer({ date, clipCount, ver }: { date: string; clipCount: number; ver?: string }) {
  const [playing, setPlaying] = useState(false);
  const [format, setFormat] = useState<'landscape' | 'story'>('landscape');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const seekingRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const durationRef = useRef(0);

  // Keep durationRef in sync
  useEffect(() => { durationRef.current = duration; }, [duration]);

  const dateObj = new Date(date + 'T12:00:00');
  const label = dateObj.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  // Cache-bust with ver param when montage is regenerated
  const baseSrc = format === 'story' ? `/api/serve/story/${date}` : `/api/serve/montage/${date}`;
  const videoSrc = ver ? `${baseSrc}?v=${ver}` : baseSrc;

  // Reset state when video source changes (must run BEFORE binding effect)
  useEffect(() => {
    setCurrentTime(0);
    durationRef.current = 0;
    setBuffered(0);
    setPlaying(false);
  }, [videoSrc]);

  // Update time and buffered progress
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onTimeUpdate = () => {
      if (!seekingRef.current) setCurrentTime(video.currentTime);
    };
    const onDurationChange = () => {
      if (video.duration && isFinite(video.duration)) {
        setDuration(video.duration);
        durationRef.current = video.duration;
      }
    };
    const onLoadedMetadata = () => {
      if (video.duration && isFinite(video.duration)) {
        setDuration(video.duration);
        durationRef.current = video.duration;
      }
    };
    const onProgress = () => {
      if (video.buffered.length > 0) {
        setBuffered(video.buffered.end(video.buffered.length - 1));
      }
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);

    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('durationchange', onDurationChange);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('progress', onProgress);
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);

    // Sync: if video already loaded metadata before listeners were attached,
    // read duration directly (race condition with cached/fast-loading videos)
    if (video.duration && isFinite(video.duration)) {
      setDuration(video.duration);
      durationRef.current = video.duration;
    }
    if (video.buffered.length > 0) {
      setBuffered(video.buffered.end(video.buffered.length - 1));
    }

    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('durationchange', onDurationChange);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('progress', onProgress);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
    };
  }, [videoSrc]); // Only re-bind when src changes

  // Auto-hide controls when playing
  const showControlsTemporarily = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (playing) {
      controlsTimeoutRef.current = setTimeout(() => {
        if (!seekingRef.current) setShowControls(false);
      }, 3000);
    }
  }, [playing]);

  useEffect(() => {
    if (!playing) {
      setShowControls(true);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    } else {
      showControlsTemporarily();
    }
  }, [playing, showControlsTemporarily]);

  // Compute seek position from mouse event
  const getSeekFraction = useCallback((clientX: number): number => {
    if (!progressRef.current || !durationRef.current) return 0;
    const rect = progressRef.current.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  // Seek to fraction of duration
  const seekTo = useCallback((fraction: number) => {
    if (!videoRef.current || !durationRef.current) return;
    const time = fraction * durationRef.current;
    videoRef.current.currentTime = time;
    setCurrentTime(time);
  }, []);

  // Progress bar mouse/touch handling
  const handleProgressMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    seekingRef.current = true;

    // Seek immediately on mousedown
    const fraction = getSeekFraction(e.clientX);
    seekTo(fraction);

    const onMove = (ev: MouseEvent) => {
      const f = getSeekFraction(ev.clientX);
      seekTo(f);
    };
    const onUp = () => {
      seekingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      showControlsTemporarily();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [getSeekFraction, seekTo, showControlsTemporarily]);

  // Touch support for mobile
  const handleProgressTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    seekingRef.current = true;

    const touch = e.touches[0];
    const fraction = getSeekFraction(touch.clientX);
    seekTo(fraction);

    const onMove = (ev: TouchEvent) => {
      const t = ev.touches[0];
      const f = getSeekFraction(t.clientX);
      seekTo(f);
    };
    const onEnd = () => {
      seekingRef.current = false;
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
      showControlsTemporarily();
    };
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
  }, [getSeekFraction, seekTo, showControlsTemporarily]);

  // Toggle play
  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    playing ? videoRef.current.pause() : videoRef.current.play();
  }, [playing]);

  // Volume
  const toggleMute = useCallback(() => {
    if (!videoRef.current) return;
    videoRef.current.muted = !muted;
    setMuted(!muted);
  }, [muted]);

  const handleVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    if (videoRef.current) {
      videoRef.current.volume = v;
      videoRef.current.muted = v === 0;
      setMuted(v === 0);
    }
  }, []);

  // Download
  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = videoSrc;
    a.download = `oneday-${date}${format === 'story' ? '-story' : ''}.mp4`;
    a.click();
  };

  // Share
  const handleShare = async () => {
    const url = window.location.origin + `/day/${date}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `One Day on Earth — ${label}`,
          text: `${clipCount} moments from around the world, stitched into one story.`,
          url,
        });
      } catch {}
    } else {
      await navigator.clipboard.writeText(url);
    }
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;

  return (
    <div className="relative w-full overflow-hidden rounded-[28px] bg-white/[0.02] border border-white/[0.06]">
      {/* Video container */}
      <div
        ref={containerRef}
        className={`relative w-full bg-black/40 ${format === 'story' ? 'max-w-[360px] mx-auto' : ''}`}
        onMouseMove={showControlsTemporarily}
        onMouseLeave={() => playing && !seekingRef.current && setShowControls(false)}
      >
        <div className={format === 'landscape' ? 'aspect-video' : ''}>
          <video
            ref={videoRef}
            src={videoSrc}
            className="h-full w-full object-cover"
            style={format === 'story' ? { aspectRatio: '9/16' } : {}}
            loop
            playsInline
            onClick={togglePlay}
          />
        </div>

        {/* Center play/pause overlay */}
        <AnimatePresence>
          {!playing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-black/30 cursor-pointer"
              onClick={() => videoRef.current?.play()}
            >
              <motion.div
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-white/15 backdrop-blur-xl border border-white/20 shadow-2xl"
              >
                <svg className="ml-1.5 h-9 w-9 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Custom controls overlay */}
        <AnimatePresence>
          {showControls && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-16 pb-3 px-4"
            >
              {/* Progress bar */}
              <div
                ref={progressRef}
                className="group relative h-5 flex items-center cursor-pointer mb-2"
                onMouseDown={handleProgressMouseDown}
                onTouchStart={handleProgressTouchStart}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Track background */}
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1 rounded-full bg-white/15 group-hover:h-1.5 transition-all" />

                {/* Buffered */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 h-1 rounded-full bg-white/25 group-hover:h-1.5 transition-all left-0"
                  style={{ width: `${bufferedPct}%` }}
                />

                {/* Progress fill */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 h-1 rounded-full bg-gradient-to-r from-[#FF6B6B] to-[#FF8A65] group-hover:h-1.5 transition-all left-0"
                  style={{ width: `${progress}%` }}
                />

                {/* Thumb dot */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-white shadow-lg scale-0 group-hover:scale-100 transition-transform"
                  style={{ left: `${progress}%` }}
                />
              </div>

              {/* Controls row */}
              <div className="flex items-center gap-3">
                {/* Play/Pause */}
                <button
                  onClick={togglePlay}
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/10 transition-colors"
                >
                  {playing ? (
                    <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                    </svg>
                  ) : (
                    <svg className="ml-0.5 h-4 w-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                {/* Time */}
                <span className="text-xs text-white/70 font-mono tabular-nums min-w-[72px] select-none">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>

                <div className="flex-1" />

                {/* Volume */}
                <div className="flex items-center gap-1.5 group/vol">
                  <button
                    onClick={toggleMute}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/10 transition-colors"
                  >
                    {muted || volume === 0 ? (
                      <svg className="h-4 w-4 text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                      </svg>
                    ) : (
                      <svg className="h-4 w-4 text-white/60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                    )}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={muted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-0 group-hover/vol:w-16 transition-all duration-200 accent-[#FF6B6B] h-1 opacity-0 group-hover/vol:opacity-100 cursor-pointer"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Info bar + actions */}
      <div className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-white/90">{label}</h2>
            <p className="text-sm text-white/40 mt-0.5">{clipCount} moment{clipCount !== 1 ? 's' : ''} from around the world</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-[#FF6B6B]/10 px-3 py-1.5">
            <div className="h-1.5 w-1.5 rounded-full bg-[#FF6B6B] animate-pulse" />
            <span className="text-xs font-medium text-[#FF6B6B]">One Day</span>
          </div>
        </div>

        {/* Format toggle + Share/Download */}
        <div className="flex items-center gap-3">
          {/* Format toggle */}
          <div className="flex rounded-2xl bg-white/[0.04] border border-white/[0.06] p-1">
            <button
              onClick={() => { setFormat('landscape'); setCurrentTime(0); }}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                format === 'landscape'
                  ? 'bg-white/[0.08] text-white/80'
                  : 'text-white/30 hover:text-white/50'
              }`}
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="2" y="4" width="20" height="14" rx="2" />
              </svg>
              16:9
            </button>
            <button
              onClick={() => { setFormat('story'); setCurrentTime(0); }}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                format === 'story'
                  ? 'bg-white/[0.08] text-white/80'
                  : 'text-white/30 hover:text-white/50'
              }`}
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="6" y="2" width="12" height="20" rx="2" />
              </svg>
              9:16
            </button>
          </div>

          <div className="flex-1" />

          {/* Share */}
          <motion.button
            onClick={handleShare}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            className="flex items-center gap-1.5 rounded-2xl bg-white/[0.04] border border-white/[0.06] px-4 py-2 text-xs font-medium text-white/50 hover:text-white/70 hover:border-white/[0.12] transition-all duration-200"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
            </svg>
            Share
          </motion.button>

          {/* Download */}
          <motion.button
            onClick={handleDownload}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            className="flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#FF6B6B] to-[#FF8A65] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-[#FF6B6B]/20 hover:shadow-[#FF6B6B]/35 transition-shadow duration-300"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            Download
          </motion.button>
        </div>
      </div>
    </div>
  );
}
