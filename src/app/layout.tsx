import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'OneDay — One Day on Earth',
  description: 'Capture a 5-second moment from your day. Together, we stitch them into the story of one day on Earth.',
  openGraph: {
    title: 'OneDay — One Day on Earth',
    description: 'Capture a 5-second moment from your day. Together, we stitch them into the story of one day on Earth.',
    type: 'website',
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
      </body>
    </html>
  );
}
