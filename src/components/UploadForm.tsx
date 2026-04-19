'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useRef, useCallback, useEffect } from 'react';

export default function UploadForm() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [nickname, setNickname] = useState('');
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  // Trimmer state
  const [videoDuration, setVideoDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [showTrimmer, setShowTrimmer] = useState(false);
  const [dragging, setDragging] = useState<'start' | 'end' | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleFile = useCallback((f: File) => {
    if (!f.type.startsWith('video/')) {
      setError('Please upload a video file (MP4, MOV, or WebM)');
      return;
    }
    setFile(f);
    setError('');
    const url = URL.createObjectURL(f);
    setPreview(url);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  // When video loads, set trim range
  const handleVideoLoaded = () => {
    const vid = videoRef.current;
    if (vid && vid.duration && isFinite(vid.duration)) {
      const dur = vid.duration;
      setVideoDuration(dur);
      setTrimStart(0);
      setTrimEnd(dur);
      setShowTrimmer(dur > 60);
    }
  };

  const trimDuration = trimEnd - trimStart;
  const trimmed = trimDuration < videoDuration - 0.1;

  // Track-based drag handling for the trimmer
  const getPercentFromEvent = (e: React.MouseEvent | MouseEvent | React.TouchEvent | Touch): number => {
    if (!trackRef.current) return 0;
    const rect = trackRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const pct = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(1, pct));
  };

  const handleTrackMouseDown = (e: React.MouseEvent) => {
    if (!trackRef.current) return;
    const pct = getPercentFromEvent(e);
    const time = pct * videoDuration;
    // If clicking closer to start handle, drag start; otherwise drag end
    const distToStart = Math.abs(time - trimStart);
    const distToEnd = Math.abs(time - trimEnd);
    if (distToStart < distToEnd) {
      setDragging('start');
      setTrimStart(Math.min(time, trimEnd - 1));
    } else {
      setDragging('end');
      setTrimEnd(Math.max(time, trimStart + 1));
    }
  };

  useEffect(() => {
    if (!dragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const pct = getPercentFromEvent(e);
      const time = pct * videoDuration;
      if (dragging === 'start') {
        setTrimStart(Math.min(time, trimEnd - 1));
      } else {
        setTrimEnd(Math.max(time, trimStart + 1));
      }
      // Seek preview video to current position
      if (videoRef.current) {
        const seekTo = dragging === 'start' ? Math.min(time, trimEnd - 1) : Math.max(time, trimStart + 1);
        videoRef.current.currentTime = seekTo;
      }
    };

    const handleMouseUp = () => {
      setDragging(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, trimEnd, trimStart, videoDuration]);

  const handleSubmit = async () => {
    if (!file) return;
    setUploading(true);
    setError('');

    const formData = new FormData();
    formData.append('video', file);
    formData.append('caption', caption);
    formData.append('location', location);
    formData.append('nickname', nickname || 'Anonymous');

    // Send trim parameters if trimmed
    if (trimmed) {
      formData.append('trimStart', trimStart.toFixed(2));
      formData.append('trimEnd', trimEnd.toFixed(2));
    }

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setSuccess(true);
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  // Format seconds to M:SS
  const fmt = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  const startPct = videoDuration > 0 ? (trimStart / videoDuration) * 100 : 0;
  const endPct = videoDuration > 0 ? (trimEnd / videoDuration) * 100 : 100;

  return (
    <div className="mx-auto max-w-lg">
      <AnimatePresence mode="wait">
        {success ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-4 py-20"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20, delay: 0.1 }}
              className="flex h-20 w-20 items-center justify-center rounded-full bg-[#4CAF50]/15 border border-[#4CAF50]/20"
            >
              <svg className="h-10 w-10 text-[#4CAF50]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </motion.div>
            <h2 className="text-xl font-semibold text-white/90">Moment captured!</h2>
            <p className="text-white/40 text-sm">Your clip is now part of today&apos;s story</p>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-6"
          >
            {/* Upload Area */}
            {!preview ? (
              <motion.div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-[28px] border-2 border-dashed p-16 transition-all duration-300 ${
                  dragOver
                    ? 'border-[#FF6B6B] bg-[#FF6B6B]/5'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                  }}
                />
                <motion.div
                  className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B6B]/20 to-[#FF8A65]/20 border border-[#FF6B6B]/20 mb-6"
                  whileHover={{ scale: 1.05 }}
                >
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#FF6B6B]/60">
                    <div className="h-10 w-10 rounded-full bg-[#FF6B6B]/30" />
                    <div className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-[#FF6B6B]/40" />
                  </div>
                </motion.div>
                <p className="text-base font-medium text-white/70 mb-1">Drop your clip here</p>
                <p className="text-sm text-white/30">MP4, MOV, or WebM — any length, up to 500MB</p>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="relative overflow-hidden rounded-[28px] bg-white/[0.03] border border-white/[0.06]"
              >
                <video
                  ref={videoRef}
                  src={preview}
                  className="aspect-video w-full object-cover"
                  autoPlay
                  loop
                  muted
                  playsInline
                  onLoadedMetadata={handleVideoLoaded}
                />
                <button
                  onClick={() => { setFile(null); setPreview(null); setShowTrimmer(false); setVideoDuration(0); }}
                  className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 backdrop-blur-sm text-white/70 hover:text-white transition-colors"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                {/* Duration badge */}
                {videoDuration > 0 && (
                  <div className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-medium text-white/80 backdrop-blur-sm">
                    {fmt(videoDuration)}
                  </div>
                )}
              </motion.div>
            )}

            {/* Trimmer — shown when video > 60s */}
            {showTrimmer && preview && videoDuration > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="rounded-[20px] bg-white/[0.03] border border-white/[0.06] p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-white/60">Trim your clip</h3>
                  <span className="text-xs text-[#FF6B6B]/80 font-medium">
                    {fmt(trimDuration)} selected {trimmed ? <span className="text-white/30">(from {fmt(videoDuration)})</span> : null}
                  </span>
                </div>

                {/* Custom range slider */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-white/40">
                    <span>{fmt(trimStart)}</span>
                    <span>{fmt(trimEnd)}</span>
                  </div>

                  {/* Timeline track */}
                  <div
                    ref={trackRef}
                    className="relative h-10 flex items-center cursor-pointer select-none touch-none"
                    onMouseDown={handleTrackMouseDown}
                  >
                    {/* Full track bg */}
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-white/[0.08]" />

                    {/* Selected range */}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 h-2 rounded-full bg-gradient-to-r from-[#FF6B6B]/70 to-[#FF8A65]/70"
                      style={{
                        left: `${startPct}%`,
                        width: `${endPct - startPct}%`,
                      }}
                    />

                    {/* Thumbnail strip (video frames) — visual only */}
                    {preview && (
                      <div className="absolute inset-x-0 top-0 h-full rounded-lg overflow-hidden opacity-20">
                        <video
                          src={preview}
                          muted
                          className="h-full w-full object-cover"
                          style={{ pointerEvents: 'none' }}
                        />
                      </div>
                    )}

                    {/* Start handle */}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 z-10"
                      style={{ left: `calc(${startPct}% - 8px)` }}
                    >
                      <div className="w-4 h-10 rounded-lg bg-[#FF6B6B] shadow-lg shadow-[#FF6B6B]/30 flex items-center justify-center cursor-grab active:cursor-grabbing">
                        <div className="w-0.5 h-4 bg-white/70 rounded-full" />
                      </div>
                    </div>

                    {/* End handle */}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 z-10"
                      style={{ left: `calc(${endPct}% - 8px)` }}
                    >
                      <div className="w-4 h-10 rounded-lg bg-[#FF8A65] shadow-lg shadow-[#FF8A65]/30 flex items-center justify-center cursor-grab active:cursor-grabbing">
                        <div className="w-0.5 h-4 bg-white/70 rounded-full" />
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-white/25 text-center">
                    Drag the handles to select the best part. Each clip contributes up to 60s in the daily montage.
                  </p>
                </div>
              </motion.div>
            )}

            {/* Form Fields */}
            {preview && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm font-medium text-white/50 mb-2">Your name</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Anonymous"
                    className="w-full rounded-2xl bg-white/[0.04] border border-white/[0.08] px-5 py-3.5 text-white/90 placeholder:text-white/20 focus:outline-none focus:border-[#FF6B6B]/40 focus:ring-1 focus:ring-[#FF6B6B]/20 transition-all duration-200"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/50 mb-2">Caption</label>
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="What's happening in this moment?"
                    maxLength={100}
                    className="w-full rounded-2xl bg-white/[0.04] border border-white/[0.08] px-5 py-3.5 text-white/90 placeholder:text-white/20 focus:outline-none focus:border-[#FF6B6B]/40 focus:ring-1 focus:ring-[#FF6B6B]/20 transition-all duration-200"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/50 mb-2">Location</label>
                  <div className="relative">
                    <svg className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-white/20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                    </svg>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Pittsburgh, PA"
                      className="w-full rounded-2xl bg-white/[0.04] border border-white/[0.08] pl-11 pr-5 py-3.5 text-white/90 placeholder:text-white/20 focus:outline-none focus:border-[#FF6B6B]/40 focus:ring-1 focus:ring-[#FF6B6B]/20 transition-all duration-200"
                    />
                  </div>
                </div>

                {error && (
                  <motion.p
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-sm text-[#FF6B6B]"
                  >
                    {error}
                  </motion.p>
                )}

                <motion.button
                  onClick={handleSubmit}
                  disabled={uploading}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full rounded-2xl bg-gradient-to-r from-[#FF6B6B] to-[#FF8A65] py-4 text-base font-semibold text-white shadow-lg shadow-[#FF6B6B]/25 hover:shadow-[#FF6B6B]/40 transition-shadow duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {uploading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Adding your moment...
                    </span>
                  ) : (
                    'Add Your Moment'
                  )}
                </motion.button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
