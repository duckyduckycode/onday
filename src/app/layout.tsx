import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'OneDay — One Day on Earth',
  description: 'Capture a moment from your day. Together, we stitch them into the story of one day on Earth.',
  openGraph: {
    title: 'OneDay — One Day on Earth',
    description: 'Capture a moment from your day. Together, we stitch them into the story of one day on Earth.',
    type: 'website',
    images: ['/api/og'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OneDay — One Day on Earth',
    description: 'Capture a moment from your day. Together, we stitch them into the story of one day on Earth.',
    images: ['/api/og'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body className="min-h-screen bg-[#0a0a0b] text-white antialiased">
        {children}
        <footer className="border-t border-white/[0.04] py-8 text-center">
          <p className="text-xs text-white/20">
            <a href="/" className="hover:text-white/40 transition-colors">oneday.earth</a>
            {' · '}a moment from every day
          </p>
        </footer>
      </body>
    </html>
  );
}
