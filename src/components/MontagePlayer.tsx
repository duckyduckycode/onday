'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useState, useRef } from 'react';

export default function MontagePlayer({ date, clipCount }: { date: string; clipCount: number }) {
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const dateObj = new Date(date + 'T12:00:00');
  const label = dateObj.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="relative w-full overflow-hidden rounded-[28px] bg-white/[0.02] border border-white/[0.06]">
      {/* Video */}
      <div className="relative aspect-video w-full bg-black/40">
        <video
          ref={videoRef}
          src={`/api/serve/montage/${date}`}
          className="h-full w-full object-cover"
          loop
          playsInline
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onClick={() => {
            if (videoRef.current) {
              playing ? videoRef.current.pause() : videoRef.current.play();
            }
          }}
        />

        {/* Play/Pause overlay */}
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
      </div>

      {/* Info bar */}
      <div className="flex items-center justify-between p-5">
        <div>
          <h2 className="text-lg font-semibold text-white/90">{label}</h2>
          <p className="text-sm text-white/40 mt-0.5">{clipCount} moment{clipCount !== 1 ? 's' : ''} from around the world</p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-[#FF6B6B]/10 px-3 py-1.5">
          <div className="h-1.5 w-1.5 rounded-full bg-[#FF6B6B] animate-pulse" />
          <span className="text-xs font-medium text-[#FF6B6B]">One Day</span>
        </div>
      </div>
    </div>
  );
}
