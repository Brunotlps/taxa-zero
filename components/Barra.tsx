import { CarroEmMovimento, Marca } from '@/components/Icones';

// Barra roxa do topo: marca, saudação e "Sair" (o admin não tem "Sair" na simulação)
export function Barra({ nome, aoSair }: { nome?: string; aoSair?: () => void }) {
  return (
    <header className="barra">
      <Marca />
      <CarroEmMovimento className="barra-carro" />
      <div className="quem">
        {nome && <span>Olá, {nome}</span>}
        {aoSair && (
          <button type="button" className="sair" onClick={aoSair}>
            Sair
          </button>
        )}
      </div>
    </header>
  );
}
