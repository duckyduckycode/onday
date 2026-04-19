import Navbar from '@/components/Navbar';
import UploadForm from '@/components/UploadForm';

export default function UploadPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0b]">
      <Navbar active="upload" />

      <main className="mx-auto max-w-5xl px-6 pt-28 pb-20">
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-white/90 tracking-tight mb-3">
            Add Your Moment
          </h1>
          <p className="text-base text-white/40 max-w-md">
            Capture a moment from your day — up to 60 seconds. A sunrise, a coffee, a walk — whatever makes today yours.
          </p>
        </div>

        <UploadForm />
      </main>
    </div>
  );
}
