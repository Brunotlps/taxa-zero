import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

const urbanist = localFont({
  src: './fonts/Urbanist-VariableFont_wght.ttf',
  weight: '100 900',
  display: 'swap',
});

// Endereço oficial do site: as tags de pré-visualização (Open Graph) usam URLs absolutas a partir dele
const SITE = 'https://taxazero.showfair.com.br';
const TITULO = 'Taxa Zero · Showfair';
const DESCRICAO = 'Fez 10 corridas na semana, taxa zero. Com 15, você ganha também R$ 2 por corrida. Campanha para motoristas parceiros de Ji-Paraná.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Showfair',
    url: '/',
    title: TITULO,
    description: DESCRICAO,
    // og:image vem de app/opengraph-image.tsx (1200x630)
  },
  twitter: { card: 'summary_large_image', title: TITULO, description: DESCRICAO },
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
