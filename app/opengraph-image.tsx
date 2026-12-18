import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

// Imagem da pré-visualização do link (og:image), gerada no build como PNG 1200x630
export const alt = 'Campanha Taxa Zero da Showfair: fez 10 corridas na semana, taxa zero.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Imagem() {
  const marca = await readFile(join(process.cwd(), 'public', 'marca-showfair.svg'));
  const motivo = await readFile(join(process.cwd(), 'public', 'motivo-login.svg'));
  const dataUri = (b: Buffer) => `data:image/svg+xml;base64,${b.toString('base64')}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#8100cc',
          color: '#ffffff',
          padding: '64px 72px',
          position: 'relative',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={dataUri(motivo)} alt="" width={720} height={670} style={{ position: 'absolute', right: -220, top: -200, opacity: 0.9 }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={dataUri(marca)} alt="" width={236} height={50} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div
            style={{
              display: 'flex',
              alignSelf: 'flex-start',
              background: '#fff05a',
              color: '#1e1433',
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 1,
              padding: '8px 18px',
              borderRadius: 999,
            }}
          >
            CAMPANHA TAXA ZERO
          </div>
          <div style={{ display: 'flex', fontSize: 80, fontWeight: 700, lineHeight: 1.05, maxWidth: 940 }}>Fez 10 corridas na semana, taxa zero.</div>
          <div style={{ display: 'flex', fontSize: 34, lineHeight: 1.3, maxWidth: 860 }}>
            Com 15 corridas, você ganha também R$ 2 por corrida. Motoristas parceiros de Ji-Paraná.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
