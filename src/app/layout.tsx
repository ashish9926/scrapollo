import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Scrapollo',
  description: 'Extract Apollo.io contact data from a CSV without consuming email credits.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-zinc-950 text-zinc-100 min-h-screen">{children}</body>
    </html>
  );
}
