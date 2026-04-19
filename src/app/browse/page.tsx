import Navbar from '@/components/Navbar';
import BrowseCalendar from '@/components/BrowseCalendar';

export default function BrowsePage() {
  return (
    <div className="min-h-screen bg-[#0a0a0b]">
      <Navbar active="browse" />

      <main className="mx-auto max-w-5xl px-6 pt-28 pb-20">
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-white/90 tracking-tight mb-3">
            Browse Days
          </h1>
          <p className="text-base text-white/40">
            Explore the story of each day, one moment at a time
          </p>
        </div>

        <BrowseCalendar />
      </main>
    </div>
  );
}
