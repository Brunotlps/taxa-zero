'use client';

import { useEffect, useState } from 'react';
import {
  type Campanha,
  type Corrida,
  type Nivel,
  type Regras,
  type Semana,
  agruparPorDia,
  dataCurta,
  horaDaCorrida,
  horaJipa,
  mensagemDaSemana,
  nivelDe,
  progresso,
  reais,
  resultadoDaSemana,
  semanaAtual,
} from '@/lib/campanha';

type Dados = Extract<Campanha, { trocar_senha: false }>;
export type BuscarCorridas = (semanaInicio: string) => Promise<Corrida[]>;

const NOME_NIVEL: Record<Nivel, string> = { sem_nivel: 'Sem nível', ouro: 'Ouro', diamante: 'Diamante' };
const ICONE_NIVEL: Record<Nivel, string> = { sem_nivel: '○', ouro: '★', diamante: '◆' };
const MOTIVO: Record<string, string> = { frota: 'Carro da frota', sem_repasse: 'Turno pago com diária' };

function Selo({ nivel }: { nivel: Nivel }) {
  return (
    <span className={`selo ${nivel}`}>
      <span aria-hidden="true">{ICONE_NIVEL[nivel]}</span>
      {NOME_NIVEL[nivel]}
    </span>
  );
}

function Barra({ corridas, regras }: { corridas: number; regras: Regras }) {
  const pctOuro = (regras.meta_ouro / regras.meta_diamante) * 100;
  return (
    <div
      className="barra"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={regras.meta_diamante}
      aria-valuenow={Math.min(corridas, regras.meta_diamante)}
      aria-label="Corridas até o Diamante"
    >
      <div className="trilho">
        <div className="preenchido" style={{ width: `${progresso(corridas, regras) * 100}%` }} />
      </div>
      <div className={`marco ${corridas >= regras.meta_ouro ? 'atingido' : ''}`} style={{ left: `${pctOuro}%` }}>
        <span className="pino" />
        <span className="nome">Ouro · {regras.meta_ouro}</span>
      </div>
      <div className={`marco fim ${corridas >= regras.meta_diamante ? 'atingido' : ''}`} style={{ left: '100%' }}>
        <span className="pino" />
        <span className="nome">Diamante · {regras.meta_diamante}</span>
      </div>
    </div>
  );
}

function Valores({ s, regras, encerrada }: { s: Semana; regras: Regras; encerrada: boolean }) {
  const garantido = s.corridas >= regras.meta_ouro ? Number(s.taxa) + Number(s.bonus) : 0;
  return (
    <dl className="linhas">
      <dt>Taxas das corridas que contam</dt>
      <dd>{reais(s.taxa)}</dd>
      <dt>Bônus Diamante</dt>
      <dd>{reais(s.bonus)}</dd>
      <dt className="total">{encerrada ? 'Você ganhou nesta semana' : 'Garantido até agora'}</dt>
      <dd className="total">{reais(garantido)}</dd>
    </dl>
  );
}

function CardSemana({ s, regras, encerrada }: { s: Semana; regras: Regras; encerrada: boolean }) {
  const nivel = nivelDe(s.corridas, regras);
  const msg = encerrada ? resultadoDaSemana(s, regras) : mensagemDaSemana(s, regras);
  return (
    <section className="card">
      <span className="rotulo">
        {encerrada ? 'Semana encerrada' : 'Semana atual'} · {dataCurta(s.inicio)} a {dataCurta(s.fim)}
      </span>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <div className="numero-grande">{s.corridas}</div>
          <div className="secundario">{s.corridas === 1 ? 'corrida que conta' : 'corridas que contam'}</div>
        </div>
        <Selo nivel={nivel} />
      </div>
      <Barra corridas={s.corridas} regras={regras} />
      <div className={`mensagem ${encerrada ? 'encerrada' : ''}`}>
        <strong>{msg.titulo}</strong>
        <span>{msg.texto}</span>
      </div>
      <Valores s={s} regras={regras} encerrada={encerrada} />
    </section>
  );
}

// O que cada corrida rende para o motorista, conforme o nível da semana
function rotuloDaTaxa(c: Corrida, nivel: Nivel, encerrada: boolean): string {
  if (!c.conta) return MOTIVO[c.motivo ?? ''] ?? 'Não conta';
  if (nivel === 'diamante') return encerrada ? 'Taxa devolvida + bônus' : 'Taxa garantida + bônus';
  if (nivel === 'ouro') return encerrada ? 'Taxa devolvida' : 'Taxa garantida';
  return encerrada ? 'Taxa cobrada (sem nível)' : 'Volta se chegar no Ouro';
}

function ListaCorridas({
  semana,
  regras,
  encerrada,
  buscar,
}: {
  semana: Semana;
  regras: Regras;
  encerrada: boolean;
  buscar: BuscarCorridas;
}) {
  const [corridas, setCorridas] = useState<Corrida[] | null>(null);
  const [erro, setErro] = useState(false);
  const nivel = nivelDe(semana.corridas, regras);

  useEffect(() => {
    let cancelado = false;
    setCorridas(null);
    setErro(false);
    buscar(semana.inicio)
      .then((c) => !cancelado && setCorridas(c))
      .catch(() => !cancelado && setErro(true));
    return () => {
      cancelado = true;
    };
  }, [semana.inicio, buscar]);

  const naoContam = corridas?.filter((c) => !c.conta).length ?? 0;

  return (
    <section className="card">
      <h3>Suas corridas da semana</h3>
      {erro && <p className="erro">Não conseguimos carregar as corridas agora.</p>}
      {!erro && corridas === null && <p className="secundario">Carregando…</p>}
      {corridas && corridas.length === 0 && <p className="secundario">Nenhuma corrida concluída nesta semana ainda.</p>}
      {corridas && corridas.length > 0 && (
        <>
          <p className="legenda">
            {corridas.length} {corridas.length === 1 ? 'corrida concluída' : 'corridas concluídas'}
            {naoContam > 0 ? `, ${naoContam} não ${naoContam === 1 ? 'conta' : 'contam'} para a campanha` : ''}. Horários de Ji-Paraná.
          </p>
          <div className="corridas">
            {agruparPorDia(corridas).map((g) => (
              <div key={g.dia} className="dia">
                <div className="dia-titulo">{g.dia}</div>
                {g.corridas.map((c) => (
                  <div key={c.request_id} className={`corrida ${c.conta ? '' : 'nao-conta'}`}>
                    <div className="corrida-hora">{horaDaCorrida(c.quando)}</div>
                    <div className="corrida-info">
                      <span>
                        {c.forma} · {reais(c.valor)}
                      </span>
                      <span className="legenda">{rotuloDaTaxa(c, nivel, encerrada)}</span>
                    </div>
                    <div className="corrida-taxa">
                      {c.conta ? (
                        <>
                          <span>{reais(c.taxa ?? 0)}</span>
                          {nivel === 'diamante' && <span className="legenda bonus">+ {reais(regras.bonus_corrida)}</span>}
                        </>
                      ) : (
                        <span className="legenda">—</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="legenda">
            Valor = preço da corrida antes de cupom. Taxa = o que a Showfair reteve na corrida; é o valor que volta para você a partir do Ouro.
          </p>
        </>
      )}
    </section>
  );
}

function SeletorSemanas({
  semanas,
  atual,
  escolhida,
  aoEscolher,
}: {
  semanas: Semana[];
  atual: string | null;
  escolhida: string;
  aoEscolher: (inicio: string) => void;
}) {
  if (semanas.length < 2) return null;
  return (
    <nav className="seletor" aria-label="Semanas da campanha">
      {semanas.map((s, i) => (
        <button
          key={s.inicio}
          className={`chip ${s.inicio === escolhida ? 'ativo' : ''}`}
          aria-pressed={s.inicio === escolhida}
          onClick={() => aoEscolher(s.inicio)}
        >
          <span>{s.inicio === atual ? 'Esta semana' : `Semana ${i + 1}`}</span>
          <span className="chip-data">
            {dataCurta(s.inicio)} a {dataCurta(s.fim)}
          </span>
        </button>
      ))}
    </nav>
  );
}

function ComoFunciona({ regras }: { regras: Regras }) {
  return (
    <section className="card">
      <h3>Como funciona</h3>
      <div className="niveis">
        <div className="nivel-item">
          <Selo nivel="ouro" />
          <span>
            {regras.meta_ouro} corridas ou mais na semana: taxa zero em <strong>todas</strong> as corridas da semana, inclusive nas primeiras.
          </span>
        </div>
        <div className="nivel-item">
          <Selo nivel="diamante" />
          <span>
            {regras.meta_diamante} corridas ou mais: taxa zero e mais {reais(regras.bonus_corrida)} por corrida, também em todas.
          </span>
        </div>
      </div>
      <p className="legenda">
        A semana vai de segunda a domingo (horário de Ji-Paraná). Contam as corridas concluídas no seu carro, fora turno pago com diária.
        Campanha de {dataCurta(regras.inicio)} a {dataCurta(regras.fim)}. Os valores mostrados são uma prévia; o pagamento é feito pela Showfair
        após o fechamento.
      </p>
    </section>
  );
}

function Resumo({ semanas }: { semanas: Semana[] }) {
  const total = semanas.reduce((a, s) => a + Number(s.garantido), 0);
  return (
    <section className="card">
      <h2>Resumo da campanha</h2>
      <div>
        <div className="rotulo">Total que você ganhou</div>
        <div className="valor">{reais(total)}</div>
      </div>
      <div className="semanas">
        {semanas.map((s) => (
          <div className="semana-linha" key={s.inicio}>
            <span>
              {dataCurta(s.inicio)} a {dataCurta(s.fim)}
              <br />
              <span className="legenda">
                {s.corridas} {s.corridas === 1 ? 'corrida' : 'corridas'}
              </span>
            </span>
            <Selo nivel={s.nivel} />
            <strong>{reais(s.garantido)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Painel({ dados, buscarCorridas }: { dados: Dados; buscarCorridas: BuscarCorridas }) {
  const atualizado = horaJipa(dados.atualizado_em);
  const atual = semanaAtual(dados);
  const padrao = atual?.inicio ?? dados.semanas.at(-1)?.inicio ?? '';
  const [escolhida, setEscolhida] = useState(padrao);

  useEffect(() => setEscolhida(padrao), [padrao]);

  const semana = dados.semanas.find((s) => s.inicio === escolhida) ?? (atual && atual.inicio === escolhida ? atual : null);
  const encerrada = semana ? semana.inicio !== dados.semana_atual : false;

  return (
    <>
      <section className="capa">
        <span className="rotulo">Campanha Taxa Zero</span>
        <h1>Olá, {dados.nome}!</h1>
        {dados.status === 'antes' && <p>A campanha começa na segunda, {dataCurta(dados.regras.inicio)}. Prepare-se para rodar!</p>}
        {dados.status === 'durante' && <p>Veja quanto falta para o próximo nível e acompanhe cada corrida.</p>}
        {dados.status === 'depois' && <p>A campanha terminou em {dataCurta(dados.regras.fim)}. Obrigado por rodar com a Showfair!</p>}
      </section>

      {dados.status === 'depois' && <Resumo semanas={dados.semanas} />}

      {dados.status !== 'antes' && semana && (
        <>
          <SeletorSemanas semanas={dados.semanas} atual={dados.semana_atual} escolhida={escolhida} aoEscolher={setEscolhida} />
          <CardSemana s={semana} regras={dados.regras} encerrada={encerrada} />
          <ListaCorridas semana={semana} regras={dados.regras} encerrada={encerrada} buscar={buscarCorridas} />
        </>
      )}

      <ComoFunciona regras={dados.regras} />

      {atualizado && <p className="legenda centro">Atualizado em {atualizado} (horário de Ji-Paraná). Atualiza a cada 30 minutos.</p>}
    </>
  );
}
