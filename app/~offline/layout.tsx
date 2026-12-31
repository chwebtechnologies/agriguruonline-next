import type { Metadata } from 'next';
import '../globals.css';

export const metadata: Metadata = {
  icons: {
    icon: { url: '/logo-128.png', type: 'image/png', sizes: '128x128' },
    apple: '/logo.png',
  },
};

export default function OfflineLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head />
      <body>{children}</body>
    </html>
  );
}
