import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a0a0b] px-6">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-white/10 mb-4">404</h1>
        <p className="text-xl text-white/40 mb-2">This day hasn&apos;t happened yet</p>
        <p className="text-sm text-white/20 mb-8">Or it never will — some days are like that</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] border border-white/[0.08] px-6 py-3 text-sm font-medium text-white/60 hover:text-white/80 hover:bg-white/[0.08] transition-all"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
          Go home
        </Link>
      </div>
    </div>
  );
}
