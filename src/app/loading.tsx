'use client';

import { motion } from 'framer-motion';

export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0a0b]">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center gap-4"
      >
        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#FF6B6B] to-[#FF8A65] animate-pulse" />
        <p className="text-sm text-white/30">Loading...</p>
      </motion.div>
    </div>
  );
}
