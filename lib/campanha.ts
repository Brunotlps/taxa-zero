// Tipos e regras de exibição da campanha Taxa Zero (sem dependência de React, para testar com node --test).

export type Nivel = 'sem_nivel' | 'ouro' | 'diamante';

export type Semana = {
  inicio: string; // AAAA-MM-DD (segunda)
  fim: string; // AAAA-MM-DD (domingo)
  corridas: number;
  taxa: number; // soma das taxas das corridas que contam
  bonus: number; // R$ 2 x corridas, só no Diamante
  garantido: number; // taxa (a partir do Ouro) + bônus
  nivel: Nivel;
};

export type Regras = {
  inicio: string;
  fim: string;
  meta_ouro: number;
  meta_diamante: number;
  bonus_corrida: number;
};

export type Dados = {
  trocar_senha: false;
  nome: string;
  aceite_em: string | null;
  status: 'antes' | 'durante' | 'depois';
  hoje: string;
  semana_atual: string | null;
  semanas: Semana[];
  atualizado_em: string | null;
  regras: Regras;
};

export type Campanha = { trocar_senha: true } | Dados;

export type Corrida = {
  request_id: number;
  quando: string; // hora local de Ji-Paraná em que a corrida terminou (AAAA-MM-DDTHH:MM:SS)
  forma: string;
  valor: number;
  taxa: number | null; // null quando não conta
  conta: boolean;
  motivo: 'frota' | 'sem_repasse' | null;
};

export const DOMINIO_LOGIN = 'motorista.taxazero.invalid';

export function soDigitos(v: string): string {
  return v.replace(/\D/g, '');
}

export function emailDoCpf(cpf: string): string {
  return `${soDigitos(cpf)}@${DOMINIO_LOGIN}`;
}

export function mascararCpf(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export function reais(v: number): string {
  return moeda.format(Number(v) || 0).replace(/\u00a0/g, ' ');
}

// "21/12" a partir de "2026-12-21"
export function dataCurta(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

// "21/12/2026" a partir de "2026-12-21"
export function dataLonga(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

const FUSO = 'America/Porto_Velho'; // Ji-Paraná: UTC-4, sem horário de verão

// Horário da última carga no fuso de Ji-Paraná: "17/12 às 08:47"
export function horaJipa(isoUtc: string | null): string | null {
  if (!isoUtc) return null;
  const t = new Date(isoUtc);
  if (Number.isNaN(t.getTime())) return null;
  return new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    .format(t)
    .replace(',', ' às');
}

// Data e hora de um aceite: "17/12/2026, às 19h30"
export function momentoJipa(isoUtc: string): string {
  const t = new Date(isoUtc);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(t)
      .map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month}/${p.year}, às ${p.hour}h${p.minute}`;
}

export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

export function nivelDe(corridas: number, r: Regras): Nivel {
  if (corridas >= r.meta_diamante) return 'diamante';
  if (corridas >= r.meta_ouro) return 'ouro';
  return 'sem_nivel';
}

export const NOME_NIVEL: Record<Nivel, string> = { sem_nivel: 'Sem nível', ouro: 'Ouro', diamante: 'Diamante' };
export const ORDEM_NIVEL: Record<Nivel, number> = { sem_nivel: 0, ouro: 1, diamante: 2 };

function somaDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export function diaDaSemana(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
}

// As semanas da campanha (segunda a domingo), numeradas a partir de 1
export function semanasDaCampanha(r: Regras): { n: number; inicio: string; fim: string }[] {
  const lista = [];
  for (let ini = r.inicio, n = 1; ini <= r.fim; ini = somaDias(ini, 7), n++) lista.push({ n, inicio: ini, fim: somaDias(ini, 6) });
  return lista;
}

export function periodo(inicio: string, fim: string): string {
  return `${dataCurta(inicio)} a ${dataCurta(fim)}`;
}

export function semanaVazia(inicio: string): Semana {
  return { inicio, fim: somaDias(inicio, 6), corridas: 0, taxa: 0, bonus: 0, garantido: 0, nivel: 'sem_nivel' };
}

// Texto com trechos em negrito: as posições ímpares do array vão em negrito
export type Fala = { titulo: string; apoio: string[] };

const faltam = (n: number, coisa = '') => (n === 1 ? `Falta 1${coisa ? ' ' + coisa : ''}` : `Faltam ${n}${coisa ? ' ' + coisa + 's' : ''}`);

// O que o bloco roxo diz sobre a semana (textos do protótipo do marketing)
export function falaDaSemana(s: Pick<Semana, 'corridas' | 'taxa' | 'bonus'>, r: Regras, emAndamento: boolean): Fala {
  const x = s.corridas;
  const taxa = Number(s.taxa) || 0;
  const bonus = Number(s.bonus) || 0;
  const nivel = nivelDe(x, r);
  const garantido = nivel === 'sem_nivel' ? 0 : taxa + bonus;

  if (!emAndamento) {
    if (nivel === 'diamante')
      return {
        titulo: 'Semana fechada no Diamante.',
        apoio: ['Você ganhou ', reais(garantido), `: ${reais(taxa)} em taxas de volta + ${reais(bonus)} de bônus.`],
      };
    if (nivel === 'ouro') return { titulo: 'Semana fechada no Ouro.', apoio: ['Você ganhou ', reais(garantido), ' em taxas de volta.'] };
    if (x === 0) return { titulo: 'Semana fechada sem nível.', apoio: ['Nenhuma corrida contou nesta semana.'] };
    const f = r.meta_ouro - x;
    return {
      titulo: 'Semana fechada sem nível.',
      apoio: [`Você fez ${plural(x, 'corrida', 'corridas')}, ${f === 1 ? 'faltou 1' : `faltaram ${f}`} para o Ouro. As taxas foram cobradas normalmente.`],
    };
  }

  if (nivel === 'diamante')
    return {
      titulo: `Você já garantiu ${reais(garantido)}.`,
      apoio: [
        `${reais(taxa)} em taxas + ${reais(bonus)} de bônus. Agora, cada corrida que você fizer, você leva a taxa e mais ${reais(r.bonus_corrida)}!`,
      ],
    };
  if (nivel === 'ouro') {
    const f = r.meta_diamante - x;
    return {
      titulo: `Você já garantiu ${reais(garantido)}.`,
      apoio: [
        `${faltam(f, 'corrida')} para chegar no Diamante, em que você ganha mais ${reais(r.bonus_corrida)} por corrida feita. No Diamante você ganha a partir de `,
        reais(taxa + r.bonus_corrida * r.meta_diamante),
        '.',
      ],
    };
  }
  if (x === 0)
    return {
      titulo: `Faça ${r.meta_ouro} corridas e não pague taxa.`,
      apoio: ['A semana começou. Cada corrida conta para chegar no Ouro.'],
    };
  return { titulo: `${faltam(r.meta_ouro - x)} para chegar no Ouro.`, apoio: ['No nível Ouro você garante ', reais(taxa), '.'] };
}

// "fecha domingo, 23h59 · faltam 3 dias e 4 h": fimIso é o domingo; agora em milissegundos UTC
export function prazoDaSemana(fimIso: string, agora: number): string {
  const [a, m, d] = fimIso.split('-').map(Number);
  const fecha = Date.UTC(a, m - 1, d + 1, 4); // segunda 00:00 em Ji-Paraná = 04:00 UTC
  const h = Math.max(0, Math.floor((fecha - agora) / 36e5));
  const dias = Math.floor(h / 24);
  return `fecha domingo, 23h59 · ${dias >= 1 ? `faltam ${plural(dias, 'dia', 'dias')} e ${h % 24} h` : h === 1 ? 'falta 1 h' : `faltam ${h} h`}`;
}

// "Agora" para o prazo: o relógio real, ou meio-dia do "hoje" simulado (teste e admin)
export function agoraPara(hoje: string, relogio = Date.now()): number {
  const hojeReal = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(relogio);
  if (hojeReal === hoje) return relogio;
  const [a, m, d] = hoje.split('-').map(Number);
  return Date.UTC(a, m - 1, d, 16);
}

// "qua, 13/01" a partir de "2027-01-13T14:10:00" (sem conversão de fuso: já está no horário de Ji-Paraná)
export function diaDaCorrida(quando: string): string {
  const data = quando.split(/[T ]/)[0];
  return `${diaDaSemana(data)}, ${dataCurta(data)}`;
}

export function horaDaCorrida(quando: string): string {
  return (quando.split(/[T ]/)[1] ?? '').slice(0, 5);
}

// Número de cada corrida que conta, na ordem em que aconteceu (1ª, 2ª…)
export function numerarCorridas(corridas: Corrida[]): Map<number, number> {
  const ordem = new Map<number, number>();
  [...corridas]
    .filter((c) => c.conta)
    .sort((a, b) => a.quando.localeCompare(b.quando))
    .forEach((c, i) => ordem.set(c.request_id, i + 1));
  return ordem;
}

export function validarNovaSenha(senha: string, confirmacao: string, cpf: string): string | null {
  if (senha.length < 6) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (soDigitos(senha) === soDigitos(cpf) && soDigitos(senha).length === 11) return 'A senha não pode ser o seu CPF.';
  if (senha !== confirmacao) return 'As duas senhas não são iguais.';
  return null;
}
