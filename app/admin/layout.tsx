import type { Metadata } from 'next';

// O /admin não aparece em buscas (o robots.txt continua liberado; isto só pede para não indexar esta página)
export const metadata: Metadata = {
  title: 'Admin · Taxa Zero · Showfair',
  robots: { index: false, follow: false },
};

export default function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return children;
}
