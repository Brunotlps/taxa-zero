'use client';

import { useState } from 'react';
import { dataLonga, momentoJipa, type Regras } from '@/lib/campanha';
import { Barra } from '@/components/Barra';
import { IconeCheck } from '@/components/Icones';

// Texto provisório, montado com as regras do documento da campanha. O termo oficial ainda precisa ser validado.
function Clausulas({ r }: { r: Regras }) {
  return (
    <ol className="clausulas">
      <li>
        <span>
          <b>Quem pode participar</b>Motoristas parceiros de Ji-Paraná, com cadastro aprovado, rodando no próprio carro.
        </span>
      </li>
      <li>
        <span>
          <b>Período</b>De {dataLonga(r.inicio)} a {dataLonga(r.fim)}, em semanas completas, de segunda a domingo.
        </span>
      </li>
      <li>
        <span>
          <b>Nível Ouro</b>Com {r.meta_ouro} a {r.meta_diamante - 1} corridas na semana, você não paga taxa à Showfair em nenhuma corrida
          daquela semana.
        </span>
      </li>
      <li>
        <span>
          <b>Nível Diamante</b>Com {r.meta_diamante} corridas ou mais na semana, além da taxa zero, você ganha R$ {r.bonus_corrida} de bônus
          por corrida da semana.
        </span>
      </li>
      <li>
        <span>
          <b>Contagem das corridas</b>Contam as corridas concluídas como parceiro, no próprio carro. Corridas canceladas e de turno pago (carro
          da frota ou diária) não contam. O prêmio vale para todas as corridas da semana, inclusive as que vieram antes de bater a meta. O
          contador volta a zero toda segunda às 00:00 (horário de Ji-Paraná) e cada semana é independente.
        </span>
      </li>
      <li>
        <span>
          <b>Apuração e pagamento</b>A Showfair apura cada semana depois que ela fecha e paga o valor. O que este site mostra antes disso é uma
          prévia.
        </span>
      </li>
      <li>
        <span>
          <b>Seus dados</b>Para mostrar a sua campanha, este site usa o seu CPF no login e as corridas que você fez pelo app da Showfair.
        </span>
      </li>
    </ol>
  );
}

type Props =
  | { modo: 'aceitar'; regras: Regras; aoAceitar: () => Promise<string | null>; aoSair: () => void }
  | { modo: 'ler'; regras: Regras; aceiteEm: string | null; aoVoltar: () => void; nome?: string; aoSair?: () => void };

export function Termo(props: Props) {
  const [marcado, setMarcado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const lendo = props.modo === 'ler';

  async function aceitar(e: React.FormEvent) {
    e.preventDefault();
    if (props.modo !== 'aceitar') return;
    if (!marcado) return setErro('Marque que você leu e aceita o termo para continuar.');
    setEnviando(true);
    const problema = await props.aoAceitar();
    setEnviando(false);
    if (problema) setErro(problema);
  }

  return (
    <section className="tela">
      <Barra nome={lendo ? props.nome : undefined} aoSair={props.aoSair} />
      <main className="rolagem">
        <div className="corpo">
          <div className="cabeca">
            {!lendo && <span className="selo">primeiro acesso</span>}
            <h1 className="titulo-pagina">{lendo ? 'Termo da campanha.' : 'Antes de começar, o termo da campanha.'}</h1>
            {!lendo && <p className="sub-pagina">Leia as regras da Taxa Zero. Para participar e acompanhar a sua semana, você precisa aceitar.</p>}
          </div>
          <section className="card" aria-labelledby="t-termo">
            <header className="card-topo">
              <h2 id="t-termo">Termo de aceite da campanha Taxa Zero</h2>
            </header>
            <Clausulas r={props.regras} />
          </section>
        </div>
      </main>
      {props.modo === 'aceitar' ? (
        <form className="termo-pe" onSubmit={aceitar} noValidate>
          <label className="marcar">
            <input
              type="checkbox"
              checked={marcado}
              onChange={(e) => {
                setMarcado(e.target.checked);
                setErro(null);
              }}
            />
            <span>Li e aceito o termo da campanha Taxa Zero.</span>
          </label>
          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}
          <button className="btn-primario" disabled={enviando}>
            {enviando ? 'Salvando…' : 'Aceitar e participar'}
          </button>
          <button type="button" className="btn-texto" onClick={props.aoSair}>
            Agora não
          </button>
        </form>
      ) : (
        <div className="termo-pe">
          {props.aceiteEm && (
            <p className="aceite-feito">
              <span className="ic">
                <IconeCheck />
              </span>
              <span>Você aceitou este termo em {momentoJipa(props.aceiteEm)}.</span>
            </p>
          )}
          <button type="button" className="btn-primario" onClick={props.aoVoltar}>
            Voltar
          </button>
        </div>
      )}
    </section>
  );
}
