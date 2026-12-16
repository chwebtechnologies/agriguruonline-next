import type { Metadata } from 'next';
import '../globals.css';

export const metadata: Metadata = {
  icons: {
    icon: '/agriguruonline.ico',
    shortcut: '/agriguruonline.ico',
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
