'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  agoraPara,
  diaDaCorrida,
  diaDaSemana,
  dataCurta,
  dataLonga,
  falaDaSemana,
  horaDaCorrida,
  horaJipa,
  momentoJipa,
  nivelDe,
  numerarCorridas,
  ORDEM_NIVEL,
  periodo,
  plural,
  prazoDaSemana,
  reais,
  semanasDaCampanha,
  semanaVazia,
  type Corrida,
  type Dados,
  type Nivel,
  type Regras,
  type Semana,
} from '@/lib/campanha';
import { Barra } from '@/components/Barra';
import { Termo } from '@/components/Termo';
import {
  CarroEmMovimento,
  ChipNivel,
  ComDestaque,
  IconeAbaCampanha,
  IconeAbaRegras,
  IconeAbaSemana,
  IconeCadeado,
  IconeCheck,
  IconeDiamante,
  IconeOuro,
  IconeRelogio,
  IconeTraco,
} from '@/components/Icones';

export type BuscarCorridas = (semana: string) => Promise<Corrida[]>;
type Aba = 'semana' | 'campanha' | 'regras';
type Props = {
  dados: Dados;
  buscarCorridas: BuscarCorridas;
  aoSair?: () => void;
  avisos?: boolean; // aviso "Você chegou no Ouro" (só para o motorista, não na simulação do admin)
};

export function Painel({ dados, buscarCorridas, aoSair, avisos = false }: Props) {
  const r = dados.regras;
  const todas = useMemo(() => semanasDaCampanha(r), [r]);
  const porInicio = useMemo(() => new Map(dados.semanas.map((s) => [s.inicio, s])), [dados.semanas]);
  const padrao = dados.semana_atual ?? (dados.status === 'depois' ? (dados.semanas.at(-1)?.inicio ?? r.inicio) : r.inicio);

  const [aba, setAba] = useState<Aba>('semana');
  const [semana, setSemana] = useState(padrao);
  const [lendoTermo, setLendoTermo] = useState(false);
  const [aviso, setAviso] = useState<{ nivel: Nivel; titulo: string; texto: string } | null>(null);

  useEffect(() => setSemana(padrao), [padrao]);

  // Aviso quando o motorista sobe de nível desde a última visita
  useEffect(() => {
    if (!avisos || !dados.semana_atual) return;
    const s = porInicio.get(dados.semana_atual);
    if (!s) return;
    const chave = `taxa-zero-nivel-${dados.semana_atual}`;
    const antes = (localStorage.getItem(chave) as Nivel | null) ?? 'sem_nivel';
    localStorage.setItem(chave, s.nivel);
    if (ORDEM_NIVEL[s.nivel] <= ORDEM_NIVEL[antes]) return;
    setAviso(
      s.nivel === 'diamante'
        ? { nivel: s.nivel, titulo: 'Você chegou no Diamante.', texto: `Mais ${reais(r.bonus_corrida)} por cada uma das ${s.corridas} corridas: ${reais(s.bonus)} de bônus.` }
        : { nivel: s.nivel, titulo: 'Você chegou no Ouro.', texto: `A taxa das suas ${s.corridas} corridas volta para você: ${reais(s.taxa)}.` },
    );
    const t = setTimeout(() => setAviso(null), 4500);
    return () => clearTimeout(t);
  }, [avisos, dados.semana_atual, porInicio, r.bonus_corrida]);

  // Semanas que já começaram: dá para navegar entre elas com as setas
  const ultima = dados.semana_atual ?? (dados.status === 'depois' ? r.fim : null);
  const navegaveis = todas.filter((w) => ultima && w.inicio <= ultima).map((w) => w.inicio);
  const posicao = navegaveis.indexOf(semana);

  const irPara = (a: Aba, s?: string) => {
    setAba(a);
    setSemana(s ?? padrao);
    setAviso(null);
    document.getElementById('conteudo')?.scrollTo(0, 0);
  };

  if (lendoTermo)
    return <Termo modo="ler" regras={r} aceiteEm={dados.aceite_em} nome={dados.nome} aoSair={aoSair} aoVoltar={() => setLendoTermo(false)} />;

  return (
    <section className="tela painel">
      <Barra nome={dados.nome} aoSair={aoSair} />
      {aviso && (
        <div className="aviso" role="status">
          <ChipNivel nivel={aviso.nivel} />
          <span>
            <b>{aviso.titulo}</b>
            <small>{aviso.texto}</small>
          </span>
        </div>
      )}
      <main className="rolagem" id="conteudo" data-aba={aba}>
        {aba === 'semana' && (
          <VistaSemana
            key={semana}
            dados={dados}
            numero={todas.find((s) => s.inicio === semana)?.n ?? 1}
            total={todas.length}
            semana={porInicio.get(semana) ?? semanaVazia(semana)}
            buscarCorridas={buscarCorridas}
            aoVoltar={dados.semana_atual && semana !== dados.semana_atual ? () => irPara('semana') : undefined}
            aoAnterior={posicao > 0 ? () => irPara('semana', navegaveis[posicao - 1]) : undefined}
            aoProxima={posicao >= 0 && posicao < navegaveis.length - 1 ? () => irPara('semana', navegaveis[posicao + 1]) : undefined}
          />
        )}
        {aba === 'campanha' && <VistaCampanha dados={dados} todas={todas} porInicio={porInicio} abrir={(s) => irPara('semana', s)} />}
        {aba === 'regras' && <VistaRegras r={r} aceiteEm={dados.aceite_em} lerTermo={() => setLendoTermo(true)} />}
      </main>
      <nav className="abas" aria-label="Seções">
        {(
          [
            ['semana', 'Semana', <IconeAbaSemana key="s" />],
            ['campanha', 'Campanha', <IconeAbaCampanha key="c" />],
            ['regras', 'Como funciona', <IconeAbaRegras key="r" />],
          ] as const
        ).map(([id, rotulo, icone]) => (
          <button key={id} type="button" aria-current={aba === id ? 'page' : undefined} onClick={() => irPara(id)}>
            {icone}
            {rotulo}
          </button>
        ))}
      </nav>
    </section>
  );
}

/* ---------------- Semana ---------------- */

function Trilha({ x, r }: { x: number; r: Regras }) {
  const pinos = (de: number, ate: number) =>
    Array.from({ length: ate - de + 1 }, (_, k) => <i key={de + k} className={`pino${de + k <= x ? ' cheio' : ''}`} />);
  const nivel = nivelDe(x, r);
  const leitura =
    nivel === 'diamante'
      ? `${x} corridas: nível Diamante atingido`
      : nivel === 'ouro'
        ? `${x} de ${r.meta_diamante} corridas para o Diamante; Ouro atingido`
        : `${x} de ${r.meta_ouro} corridas para o Ouro`;
  return (
    <div className="trilha" role="img" aria-label={leitura}>
      <div className="trecho ate-ouro" style={{ flex: r.meta_ouro }}>
        {pinos(1, r.meta_ouro)}
      </div>
      <div className={`marco ouro${x >= r.meta_ouro ? ' atingido' : ''}`}>
        <IconeOuro />
        <small>Ouro · {r.meta_ouro}</small>
      </div>
      <div className="trecho ate-dia" style={{ flex: r.meta_diamante - r.meta_ouro }}>
        {pinos(r.meta_ouro + 1, r.meta_diamante)}
      </div>
      <div className={`marco dia${x >= r.meta_diamante ? ' atingido' : ''}`}>
        <IconeDiamante />
        <small>
          Diamante · {r.meta_diamante}
          {x > r.meta_diamante && <b> +{x - r.meta_diamante}</b>}
        </small>
      </div>
    </div>
  );
}

function VistaSemana(props: {
  dados: Dados;
  numero: number;
  total: number;
  semana: Semana;
  buscarCorridas: BuscarCorridas;
  aoVoltar?: () => void;
  aoAnterior?: () => void;
  aoProxima?: () => void;
}) {
  const { dados, semana: s } = props;
  const r = dados.regras;
  const antes = dados.status === 'antes';
  const vivo = s.inicio === dados.semana_atual || antes;
  const fala = antes
    ? {
        titulo: `A campanha começa ${diaDaSemana(r.inicio) === 'seg' ? 'segunda' : 'dia'}, ${dataCurta(r.inicio)}.`,
        apoio: [`Faça ${r.meta_ouro} corridas na semana e não pague taxa. Com ${r.meta_diamante}, você ganha também ${reais(r.bonus_corrida)} por corrida.`],
      }
    : falaDaSemana(s, r, vivo);

  return (
    <>
      <section className={`heroi${vivo ? '' : ' fechada'}`}>
        {props.aoVoltar && (
          <button type="button" className="voltar" onClick={props.aoVoltar}>
            ‹ Voltar para a semana atual
          </button>
        )}
        <div className="heroi-linha">
          <div className="navega">
            <button type="button" className="seta" aria-label="Semana anterior" disabled={!props.aoAnterior} onClick={props.aoAnterior}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M10 3.5 5.5 8l4.5 4.5" />
              </svg>
            </button>
            <p className="heroi-semana">
              semana {props.numero} de {props.total} · {periodo(s.inicio, s.fim)}
            </p>
            <button type="button" className="seta" aria-label="Próxima semana" disabled={!props.aoProxima} onClick={props.aoProxima}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M6 3.5 10.5 8 6 12.5" />
              </svg>
            </button>
          </div>
          <ChipNivel nivel={s.nivel} />
        </div>
        <div className="contagem">
          <strong>{s.corridas}</strong>
          <span>
            {s.corridas === 1 ? 'corrida feita' : 'corridas feitas'}
            <br />
            {vivo ? 'nesta semana' : 'na semana'}
          </span>
        </div>
        <Trilha x={s.corridas} r={r} />
        <h1 className="fala">{fala.titulo}</h1>
        <p className="apoio">
          <ComDestaque partes={fala.apoio} />
        </p>
        {vivo && !antes && (
          <p className="prazo">
            <IconeRelogio />
            {prazoDaSemana(s.fim, agoraPara(dados.hoje))}
          </p>
        )}
        {/* Desenho do computador (escondido no celular): o traço da marca e o carrinho andando */}
        <div className="heroi-deco" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="heroi-motivo" src="/motivo-login.svg" alt="" />
          <div className="estrada">
            <CarroEmMovimento />
          </div>
        </div>
      </section>
      <div className="corpo">
        <CardPremio s={s} r={r} vivo={vivo} />
        {!antes && <CardCorridas s={s} r={r} buscarCorridas={props.buscarCorridas} />}
        {dados.atualizado_em && <p className="nota centro">Os dados são atualizados a cada 30 minutos. Última atualização: {horaJipa(dados.atualizado_em)}.</p>}
      </div>
    </>
  );
}

function Parcela({ estado, nome, detalhe, valor }: { estado: 'feito' | 'travado' | 'neutro'; nome: string; detalhe: string; valor: number }) {
  return (
    <li className={estado}>
      <span className="ic">{estado === 'feito' ? <IconeCheck /> : estado === 'travado' ? <IconeCadeado /> : <IconeTraco />}</span>
      <span>
        <b>{nome}</b>
        <small>{detalhe}</small>
      </span>
      <span className="val">{reais(valor)}</span>
    </li>
  );
}

function CardPremio({ s, r, vivo }: { s: Semana; r: Regras; vivo: boolean }) {
  const x = s.corridas;
  const nivel = nivelDe(x, r);
  const garantido = nivel === 'sem_nivel' ? 0 : Number(s.garantido) || 0;
  const nomeTaxa = x === 0 ? 'Taxa das suas corridas' : `Taxa ${x === 1 ? 'da sua corrida' : `das ${x} corridas`}`;
  const minimoBonus = r.bonus_corrida * r.meta_diamante;
  const faltam = (n: number) => (n === 1 ? 'falta 1 corrida' : `faltam ${n}`);

  let linhas: React.ReactNode;
  let nota: string;
  if (vivo) {
    nota = 'A Showfair apura a semana depois que ela fecha e paga o valor. Até lá, este número é uma prévia.';
    if (nivel === 'sem_nivel')
      linhas = (
        <>
          <Parcela estado="travado" nome={nomeTaxa} detalhe={`volta para você no Ouro · ${faltam(r.meta_ouro - x)}`} valor={s.taxa} />
          <Parcela estado="travado" nome="Bônus Diamante" detalhe={`${reais(r.bonus_corrida)} por corrida, com ${r.meta_diamante} ou mais`} valor={minimoBonus} />
        </>
      );
    else if (nivel === 'ouro')
      linhas = (
        <>
          <Parcela estado="feito" nome={nomeTaxa} detalhe="de volta para você" valor={s.taxa} />
          <Parcela
            estado="travado"
            nome="Bônus Diamante"
            detalhe={`${reais(r.bonus_corrida)} × ${r.meta_diamante} corridas · ${faltam(r.meta_diamante - x)}`}
            valor={minimoBonus}
          />
        </>
      );
    else
      linhas = (
        <>
          <Parcela estado="feito" nome={nomeTaxa} detalhe="de volta para você" valor={s.taxa} />
          <Parcela estado="feito" nome="Bônus Diamante" detalhe={`${reais(r.bonus_corrida)} × ${x} corridas`} valor={s.bonus} />
        </>
      );
  } else {
    nota =
      nivel === 'sem_nivel'
        ? 'Toda segunda o contador volta a zero e você começa de novo.'
        : 'A Showfair apura a semana depois que ela fecha e paga o valor.';
    linhas =
      nivel === 'sem_nivel' ? (
        <Parcela estado="neutro" nome={nomeTaxa} detalhe="cobrada normalmente" valor={s.taxa} />
      ) : (
        <>
          <Parcela estado="feito" nome={nomeTaxa} detalhe="de volta para você" valor={s.taxa} />
          {nivel === 'diamante' && <Parcela estado="feito" nome="Bônus Diamante" detalhe={`${reais(r.bonus_corrida)} × ${x} corridas`} valor={s.bonus} />}
        </>
      );
  }

  return (
    <section className="card" aria-labelledby="t-premio">
      <header className="card-topo">
        <h2 id="t-premio">{vivo ? 'Seu prêmio da semana' : 'Prêmio da semana'}</h2>
        <span className="selo">{vivo ? 'prévia' : 'encerrada'}</span>
      </header>
      <p className="rotulo">{vivo ? 'Já garantido' : 'Você ganhou'}</p>
      <p className={`total${garantido ? '' : ' zero'}`}>{reais(garantido)}</p>
      <ul className="parcelas">{linhas}</ul>
      <p className="nota">{nota}</p>
    </section>
  );
}

const MOTIVO = { frota: 'carro da frota', sem_repasse: 'turno pago com diária' } as const;

function CardCorridas({ s, r, buscarCorridas }: { s: Semana; r: Regras; buscarCorridas: BuscarCorridas }) {
  const [corridas, setCorridas] = useState<Corrida[] | null>(null);
  const [erro, setErro] = useState(false);
  const [todas, setTodas] = useState(false);
  const nivel = nivelDe(s.corridas, r);

  useEffect(() => {
    let cancelado = false;
    buscarCorridas(s.inicio)
      .then((c) => !cancelado && setCorridas(c))
      .catch(() => !cancelado && setErro(true));
    return () => {
      cancelado = true;
    };
  }, [s.inicio, buscarCorridas]);

  const ordem = useMemo(() => numerarCorridas(corridas ?? []), [corridas]);
  const contam = ordem.size;
  const mostra = corridas ? (todas ? corridas : corridas.slice(0, 5)) : [];

  return (
    <section className="card" aria-labelledby="t-corridas">
      <header className="card-topo">
        <h2 id="t-corridas">Suas corridas</h2>
        {corridas && <span className="conta">{plural(contam, 'corrida', 'corridas')}</span>}
      </header>
      {erro && <p className="erro">Não conseguimos carregar as corridas agora.</p>}
      {!erro && !corridas && <p className="vazio">Carregando corridas…</p>}
      {corridas && corridas.length === 0 && <p className="vazio">Nenhuma corrida nesta semana ainda.</p>}
      {mostra.length > 0 && (
        <ol className="corridas">
          {mostra.map((c) => {
            const n = ordem.get(c.request_id);
            const taxa = Number(c.taxa) || 0;
            return (
              <li key={c.request_id} className={c.conta ? undefined : 'nao-conta'}>
                <span className="ord">
                  {n ? (
                    <>
                      {n}
                      <sup>a</sup>
                      <span className="so-leitor"> corrida</span>
                    </>
                  ) : (
                    '—'
                  )}
                </span>
                <span>
                  <b>
                    {diaDaCorrida(c.quando)} · {horaDaCorrida(c.quando)}
                  </b>
                  <small>{c.conta ? `corrida de ${reais(c.valor)} · ${c.forma}` : `não conta · ${c.motivo ? MOTIVO[c.motivo] : 'fora da campanha'}`}</small>
                </span>
                {c.conta &&
                  (nivel === 'diamante' ? (
                    <span className="ganho sim">
                      <b>+ {reais(taxa + r.bonus_corrida)}</b>
                      <small>taxa + {reais(r.bonus_corrida)}</small>
                    </span>
                  ) : nivel === 'ouro' ? (
                    <span className="ganho sim">
                      <b>+ {reais(taxa)}</b>
                      <small>taxa de volta</small>
                    </span>
                  ) : (
                    <span className="ganho nao">
                      <b>{reais(taxa)}</b>
                      <small>taxa</small>
                    </span>
                  ))}
              </li>
            );
          })}
        </ol>
      )}
      {corridas && corridas.length > 5 && (
        <button type="button" className="btn-linha" onClick={() => setTodas(!todas)}>
          {todas ? 'Mostrar só as últimas 5' : `Ver as ${corridas.length} corridas`}
        </button>
      )}
    </section>
  );
}

/* ---------------- Campanha ---------------- */

function VistaCampanha({
  dados,
  todas,
  porInicio,
  abrir,
}: {
  dados: Dados;
  todas: { n: number; inicio: string; fim: string }[];
  porInicio: Map<string, Semana>;
  abrir: (inicio: string) => void;
}) {
  const r = dados.regras;
  const atual = dados.semana_atual;
  const ultima = atual ?? (dados.status === 'depois' ? r.fim : null);
  let encerradas = 0;
  let agora = 0;

  const linhas = todas.map((w) => {
    const per = periodo(w.inicio, w.fim);
    if (!ultima || w.inicio > ultima)
      return (
        <div key={w.inicio} className="semana futura">
          <span>
            <b>Semana {w.n}</b>
            <small>{per}</small>
          </span>
          <span className="dir">
            <small>
              começa {diaDaSemana(w.inicio)}, {dataCurta(w.inicio)}
            </small>
          </span>
        </div>
      );
    const s = porInicio.get(w.inicio) ?? semanaVazia(w.inicio);
    const vivo = w.inicio === atual;
    const garantido = s.nivel === 'sem_nivel' ? 0 : Number(s.garantido) || 0;
    if (vivo) agora += garantido;
    else encerradas += garantido;
    return (
      <button key={w.inicio} type="button" className={`semana${vivo ? ' atual' : ''}`} onClick={() => abrir(w.inicio)}>
        <span>
          <b>
            Semana {w.n}
            {vivo ? ' · agora' : ''}
          </b>
          <small>
            {per} · {plural(s.corridas, 'corrida', 'corridas')}
          </small>
        </span>
        <span className="dir">
          <ChipNivel nivel={s.nivel} />
        </span>
        <span className="mini" aria-hidden="true" style={{ ['--marco' as string]: `${(r.meta_ouro / r.meta_diamante) * 100}%` }}>
          <i style={{ width: `${(Math.min(s.corridas, r.meta_diamante) / r.meta_diamante) * 100}%` }} />
        </span>
        <small>{vivo ? 'em andamento · prévia' : s.nivel === 'sem_nivel' ? 'taxas cobradas normalmente' : 'semana encerrada'}</small>
        <span className="dir">
          <b>{reais(garantido)}</b>
        </span>
      </button>
    );
  });

  return (
    <div className="corpo">
      <div>
        <h1 className="titulo-pagina">Sua campanha</h1>
        <p className="sub-pagina">
          {todas.length} semanas, de {dataLonga(r.inicio)} a {dataLonga(r.fim)}. Cada semana vale sozinha.
        </p>
      </div>
      <section className="card" aria-labelledby="t-total">
        <header className="card-topo">
          <h2 id="t-total">Garantido na campanha</h2>
        </header>
        <p className={`total${encerradas + agora ? '' : ' zero'}`}>{reais(encerradas + agora)}</p>
        <ul className="resumo-linhas">
          <li>
            <span>Semanas encerradas</span>
            <b>{reais(encerradas)}</b>
          </li>
          {atual && (
            <li>
              <span>Semana atual (prévia)</span>
              <b>{reais(agora)}</b>
            </li>
          )}
        </ul>
      </section>
      <div className="semanas">{linhas}</div>
      {ultima && <p className="nota">Toque em uma semana para ver as corridas e o prêmio dela.</p>}
    </div>
  );
}

/* ---------------- Como funciona ---------------- */

function VistaRegras({ r, aceiteEm, lerTermo }: { r: Regras; aceiteEm: string | null; lerTermo: () => void }) {
  const bonus = reais(r.bonus_corrida);
  return (
    <div className="corpo">
      <div>
        <h1 className="titulo-pagina">Como funciona</h1>
        <p className="sub-pagina">
          Fez {r.meta_ouro} corridas ou mais na semana? Você não paga taxa à Showfair em nenhuma corrida daquela semana. Com {r.meta_diamante} ou
          mais, ganha também {bonus} de bônus por corrida.
        </p>
      </div>
      <section className="card" aria-labelledby="t-niveis">
        <header className="card-topo">
          <h2 id="t-niveis">Os níveis da semana</h2>
        </header>
        <ul className="niveis">
          <li>
            <ChipNivel nivel="sem_nivel" />
            <span>
              <b>0 a {r.meta_ouro - 1} corridas</b>
              <small>Paga a taxa normal.</small>
            </span>
          </li>
          <li>
            <ChipNivel nivel="ouro" />
            <span>
              <b>
                {r.meta_ouro} a {r.meta_diamante - 1} corridas
              </b>
              <small>Taxa zero em todas as corridas da semana.</small>
            </span>
          </li>
          <li>
            <ChipNivel nivel="diamante" />
            <span>
              <b>{r.meta_diamante} corridas ou mais</b>
              <small>Taxa zero em todas + {bonus} por corrida da semana.</small>
            </span>
          </li>
        </ul>
      </section>
      <section className="card" aria-labelledby="t-regras">
        <header className="card-topo">
          <h2 id="t-regras">O que vale saber</h2>
        </header>
        <ul className="regras">
          <li>
            <span>
              <b>Vale para todas as corridas da semana</b>, inclusive as que vieram antes de bater a meta. A {r.meta_ouro}
              <sup>a</sup> corrida devolve a taxa das {r.meta_ouro - 1} anteriores, e a {r.meta_diamante}
              <sup>a</sup> dá {bonus} por cada uma das {r.meta_diamante}.
            </span>
          </li>
          <li>
            <span>
              <b>O contador volta a zero toda segunda às 00:00</b> (horário de Ji-Paraná). Cada semana é independente.
            </span>
          </li>
          <li>
            <span>
              <b>Não há teto.</b> No Diamante, cada corrida a mais rende a taxa dela e mais {bonus}.
            </span>
          </li>
          <li>
            <span>
              <b>Não contam</b> as corridas canceladas e as de turno pago (carro da frota ou diária).
            </span>
          </li>
          <li>
            <span>
              <b>Como você recebe:</b> a Showfair apura cada semana depois que ela fecha e paga o valor. Este site mostra uma prévia.
            </span>
          </li>
          <li>
            <span>
              <b>Para quem:</b> motoristas parceiros de Ji-Paraná, com cadastro aprovado, rodando no próprio carro.
            </span>
          </li>
        </ul>
      </section>
      <section className="card" aria-labelledby="t-aceite">
        <header className="card-topo">
          <h2 id="t-aceite">Seu aceite</h2>
        </header>
        {aceiteEm ? (
          <p className="aceite-feito">
            <span className="ic">
              <IconeCheck />
            </span>
            <span>Você aceitou o termo da campanha em {momentoJipa(aceiteEm)}.</span>
          </p>
        ) : (
          <p className="nota">O termo ainda não foi aceito.</p>
        )}
        <button type="button" className="btn-linha" onClick={lerTermo}>
          Ler o termo
        </button>
      </section>
    </div>
  );
}
