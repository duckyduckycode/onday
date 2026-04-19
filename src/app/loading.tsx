export default function Loading() {
  return (
    <div className="min-h-screen bg-[#0a0a0b] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 rounded-full border-2 border-[#FF6B6B]/30 border-t-[#FF6B6B] animate-spin" />
        <p className="text-sm text-white/30">Loading...</p>
      </div>
    </div>
  );
}
