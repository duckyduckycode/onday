import Navbar from '@/components/Navbar';
import MontagePlayer from '@/components/MontagePlayer';
import ClipCard from '@/components/ClipCard';
import { getClipsForDate, getMontage } from '@/lib/clips';
import { formatDisplayDate, isToday, getTimeAgo } from '@/lib/utils';
import { Montage } from '@/lib/db';
import Link from 'next/link';

export default async function DayPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const clips = getClipsForDate(date);
  const montage = getMontage(date) as Montage | undefined;
  const displayDate = formatDisplayDate(date);
  const timeAgo = getTimeAgo(date);
  const today = isToday(date);

  return (
    <div className="min-h-screen bg-[#0a0a0b]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-6 pt-28 pb-20">
        {/* Back */}
        <Link
          href="/browse"
          className="inline-flex items-center gap-2 text-sm text-white/30 hover:text-white/60 transition-colors mb-8"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
          Browse days
        </Link>

        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-white/90 tracking-tight">{displayDate}</h1>
            {today && (
              <span className="rounded-full bg-[#FF6B6B]/10 px-3 py-1 text-xs font-medium text-[#FF6B6B] border border-[#FF6B6B]/15">
                Today
              </span>
            )}
          </div>
          <p className="text-base text-white/30">
            {clips.length} moment{clips.length !== 1 ? 's' : ''} · {today ? 'Happening now' : timeAgo}
          </p>
        </div>

        {/* Montage */}
        {montage && (
          <section className="mb-12">
            <MontagePlayer date={date} clipCount={clips.length} ver={montage?.generated_at} />
          </section>
        )}

        {/* Clips Grid */}
        {clips.length > 0 ? (
          <section>
            <h2 className="text-xl font-semibold text-white/80 mb-6">All Moments</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {clips.map((clip, i) => (
                <ClipCard key={clip.id} clip={clip} index={i} />
              ))}
            </div>
          </section>
        ) : (
          <section className="text-center py-16">
            <p className="text-white/20 text-lg">No moments captured this day</p>
            {today && (
              <Link
                href="/upload"
                className="inline-flex items-center gap-2 mt-4 text-[#FF6B6B] hover:text-[#FF8A65] transition-colors text-sm font-medium"
              >
                Be the first to add one
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </Link>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
