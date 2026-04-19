'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useRef } from 'react';

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface ClipCardProps {
  clip: {
    id: number;
    filename: string;
    caption: string;
    location: string;
    nickname: string;
    duration: number;
    created_at: string;
    thumbnail: string;
  };
  index?: number;
}

export default function ClipCard({ clip, index = 0 }: ClipCardProps) {
  const [expanded, setExpanded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const time = new Date(clip.created_at + 'Z').toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05, type: 'spring', stiffness: 300, damping: 30 }}
        onClick={() => setExpanded(true)}
        className="group relative overflow-hidden rounded-3xl bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.12] transition-all duration-300 hover:shadow-xl hover:shadow-black/20 cursor-pointer"
      >
        {/* Thumbnail */}
        <div className="relative aspect-video w-full overflow-hidden bg-white/[0.02]">
          {clip.thumbnail ? (
            <img
              src={`/api/serve/thumb/${clip.id}`}
              alt={clip.caption || 'Clip thumbnail'}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <svg className="h-12 w-12 text-white/10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
              </svg>
            </div>
          )}
          {/* Duration badge */}
          <div className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-medium text-white/80 backdrop-blur-sm">
            {formatDuration(clip.duration)}
          </div>
          {/* Play overlay on hover */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all duration-300 group-hover:bg-black/20 group-hover:opacity-100">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 backdrop-blur-md">
              <svg className="ml-1 h-6 w-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="p-4 space-y-2">
          {clip.caption && (
            <p className="text-sm font-medium text-white/90 leading-snug line-clamp-2">{clip.caption}</p>
          )}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-white/40">
              {clip.location && (
                <span className="flex items-center gap-1">
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                  </svg>
                  {clip.location}
                </span>
              )}
              <span className="text-white/25">{time}</span>
            </div>
            <span className="text-xs font-medium text-white/50">by {clip.nickname}</span>
          </div>
        </div>
      </motion.div>

      {/* Expanded clip modal */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-6"
            onClick={() => setExpanded(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="relative w-full max-w-3xl overflow-hidden rounded-[28px] bg-[#0a0a0b] border border-white/[0.08]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Video player */}
              <div className="relative aspect-video w-full bg-black">
                <video
                  ref={videoRef}
                  src={`/api/serve/clip/${clip.id}`}
                  className="h-full w-full object-contain"
                  controls
                  autoPlay
                  playsInline
                />
              </div>

              {/* Info */}
              <div className="p-6 space-y-3">
                {clip.caption && (
                  <p className="text-lg font-medium text-white/90">{clip.caption}</p>
                )}
                <div className="flex items-center gap-4 text-sm text-white/40">
                  {clip.location && (
                    <span className="flex items-center gap-1.5">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                      </svg>
                      {clip.location}
                    </span>
                  )}
                  <span>{time}</span>
                  <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs font-medium text-white/50">
                    {formatDuration(clip.duration)}
                  </span>
                </div>
                <p className="text-sm text-white/30">by {clip.nickname}</p>
              </div>

              {/* Close button */}
              <button
                onClick={() => setExpanded(false)}
                className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 backdrop-blur-sm text-white/70 hover:text-white transition-colors z-10"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
