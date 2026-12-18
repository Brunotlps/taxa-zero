// Ícones e peças pequenas da tela, desenhados como no protótipo do marketing.
import { NOME_NIVEL, type Nivel } from '@/lib/campanha';

export function Marca({ className = 'marca' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src="/marca-showfair.svg" alt="showfair" width={112} height={24} />;
}

export function IconeOuro() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="2.1" fill="currentColor" />
    </svg>
  );
}

export function IconeDiamante() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.6 14.2 8 8 14.4 1.8 8Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M5 8h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconeCheck() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.5 8.5 6.5 11.5 12.5 4.8" />
    </svg>
  );
}

export function IconeCadeado() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
      <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" />
    </svg>
  );
}

export function IconeTraco() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4.5 8h7" />
    </svg>
  );
}

export function IconeRelogio() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.5V8l2.3 1.6" />
    </svg>
  );
}

export function IconeAbaSemana() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.5 17a7.5 7.5 0 1 1 15 0" />
      <path d="M12 17l4-6" />
      <circle cx="12" cy="17" r="1" />
    </svg>
  );
}

export function IconeAbaCampanha() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5.5" width="16" height="14" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </svg>
  );
}

export function IconeAbaRegras() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 7h10M9 12h10M9 17h10" />
      <circle cx="5" cy="7" r=".8" />
      <circle cx="5" cy="12" r=".8" />
      <circle cx="5" cy="17" r=".8" />
    </svg>
  );
}

export function ChipNivel({ nivel }: { nivel: Nivel }) {
  return (
    <span className={`chip n-${nivel}`}>
      {nivel === 'ouro' && <IconeOuro />}
      {nivel === 'diamante' && <IconeDiamante />}
      {NOME_NIVEL[nivel]}
    </span>
  );
}

// Texto com trechos em negrito (posições ímpares)
export function ComDestaque({ partes }: { partes: string[] }) {
  return <>{partes.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}</>;
}

// Carrinho da Showfair (branco, para fundo roxo) andando: rastro de velocidade atrás e um leve balanço.
// Só aparece no computador; no celular fica escondido pelo CSS.
export function CarroEmMovimento({ className = '' }: { className?: string }) {
  return (
    <span className={`carro-mov ${className}`} aria-hidden="true">
      <span className="rastro">
        <i />
        <i />
        <i />
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/carro-showfair-branco.png" alt="" width={408} height={167} />
    </span>
  );
}
