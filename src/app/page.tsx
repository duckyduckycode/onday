import Navbar from '@/components/Navbar';
import MontagePlayer from '@/components/MontagePlayer';
import MontagePoller from '@/components/MontagePoller';
import ClipCard from '@/components/ClipCard';
import { getClipsForDate, getMontage } from '@/lib/clips';
import { formatDate, getStats } from '@/lib/utils';
import { Montage } from '@/lib/db';
import Link from 'next/link';

export default async function Home() {
  const today = formatDate(new Date());
  const clips = getClipsForDate(today);
  const montage = getMontage(today) as Montage | undefined;
  const stats = getStats();
  const hasClips = clips.length > 0;
  const hasMontage = !!montage;

  return (
    <div className="min-h-screen bg-[#0a0a0b]">
      <Navbar active="home" />

      <main className="mx-auto max-w-5xl px-6 pt-28 pb-20">
        <MontagePoller hasClips={hasClips} hasMontage={hasMontage} />
        {/* Hero Section */}
        <section className="mb-16">
          <div className="flex items-start justify-between mb-8">
            <div>
              <h1 className="text-4xl font-bold text-white/90 tracking-tight mb-3">
                One Day on Earth
              </h1>
              <p className="text-lg text-white/40 max-w-lg">
                Capture a moment from your day. Together, we stitch them into the story of one day on Earth.
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-6 text-center">
              <div>
                <div className="text-2xl font-bold text-white/80">{stats.totalClips}</div>
                <div className="text-xs text-white/30 mt-0.5">moments</div>
              </div>
              <div className="h-8 w-px bg-white/[0.06]" />
              <div>
                <div className="text-2xl font-bold text-white/80">{stats.uniqueDays}</div>
                <div className="text-xs text-white/30 mt-0.5">days</div>
              </div>
              <div className="h-8 w-px bg-white/[0.06]" />
              <div>
                <div className="text-2xl font-bold text-white/80">{stats.uniqueNicknames}</div>
                <div className="text-xs text-white/30 mt-0.5">people</div>
              </div>
            </div>
          </div>

          {/* Today's Montage */}
          {montage && clips.length > 0 ? (
            <MontagePlayer date={today} clipCount={clips.length} ver={montage?.generated_at} />
          ) : clips.length > 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[28px] border border-white/[0.06] bg-white/[0.02] py-16">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B6B]/15 to-[#FF8A65]/15 border border-[#FF6B6B]/15 mb-5 animate-pulse">
                <svg className="h-8 w-8 text-[#FF6B6B]/60" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182" />
                </svg>
              </div>
              <p className="text-base font-medium text-white/50 mb-1">Assembling today&apos;s montage</p>
              <p className="text-sm text-white/25">{clips.length} moment{clips.length !== 1 ? 's' : ''} captured — video is being generated</p>
            </div>
          ) : (
            <Link href="/upload">
              <div className="group relative flex flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-white/[0.08] bg-white/[0.01] py-20 cursor-pointer hover:border-[#FF6B6B]/30 hover:bg-[#FF6B6B]/[0.02] transition-all duration-500">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B6B]/15 to-[#FF8A65]/15 border border-[#FF6B6B]/15 mb-6 group-hover:scale-110 transition-transform duration-500">
                  <svg className="h-10 w-10 text-[#FF6B6B]/60 group-hover:text-[#FF6B6B]/80 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
                  </svg>
                </div>
                <p className="text-xl font-semibold text-white/60 mb-2 group-hover:text-white/80 transition-colors">
                  Be the first today
                </p>
                <p className="text-sm text-white/30">Add your moment to start the story</p>
              </div>
            </Link>
          )}
        </section>

        {/* Today's Clips */}
        {clips.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-white/80">
                Today&apos;s Moments
              </h2>
              <span className="text-sm text-white/30">{clips.length} clip{clips.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {clips.map((clip, i) => (
                <ClipCard key={clip.id} clip={clip} index={i} />
              ))}
            </div>
          </section>
        )}

        {/* Empty State */}
        {clips.length === 0 && (
          <section className="text-center py-12">
            <p className="text-white/20 text-lg">No moments yet for today</p>
            <p className="text-white/10 text-sm mt-2">Be the one to start the story</p>
          </section>
        )}
      </main>
    </div>
  );
}
