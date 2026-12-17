import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const urbanist = localFont({
  src: './fonts/Urbanist-VariableFont_wght.ttf',
  weight: '100 900',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Taxa Zero · Showfair',
  description: 'Acompanhe suas corridas da semana na campanha Taxa Zero da Showfair.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#8100cc',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className={urbanist.className}>{children}</body>
    </html>
  );
}
