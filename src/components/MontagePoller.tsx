'use client';

import { useEffect, useState } from 'react';

/**
 * Polls for montage availability when clips exist but no montage is ready yet.
 * Shows generation status and auto-refreshes once the montage appears.
 */
export default function MontagePoller({ hasClips, hasMontage }: { hasClips: boolean; hasMontage: boolean }) {
  const [status, setStatus] = useState<'idle' | 'generating' | 'error'>('idle');
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!hasClips || hasMontage) {
      setStatus('idle');
      return;
    }

    setStatus('generating');
    setElapsed(0);
    const startTime = Date.now();

    const interval = setInterval(async () => {
      setElapsed(Math.round((Date.now() - startTime) / 1000));
      try {
        const today = new Date().toISOString().split('T')[0];
        const res = await fetch(`/api/montage/${today}`);
        if (!res.ok) throw new Error('API error');
        const data = await res.json();
        if (data.montage) {
          clearInterval(interval);
          setStatus('idle');
          window.location.reload();
        }
      } catch {
        // Keep polling on transient errors
      }
    }, 5000);

    // Timeout after 5 minutes — something probably went wrong
    const timeout = setTimeout(() => {
      clearInterval(interval);
      setStatus('error');
    }, 5 * 60 * 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [hasClips, hasMontage]);

  if (status === 'idle') return null;

  if (status === 'error') {
    return (
      <div className="mt-6 p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-center">
        <p className="text-red-400 text-sm">
          Montage generation is taking longer than expected. Try refreshing the page.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 p-4 rounded-2xl bg-white/5 border border-white/10 text-center">
      <div className="flex items-center justify-center gap-3">
        <div className="w-5 h-5 border-2 border-[#FF6B6B] border-t-transparent rounded-full animate-spin" />
        <p className="text-white/60 text-sm">
          Generating montage... {elapsed > 0 && <span className="text-white/40">({elapsed}s)</span>}
        </p>
      </div>
    </div>
  );
}
