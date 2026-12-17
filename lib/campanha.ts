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

export type Campanha =
  | { trocar_senha: true }
  | {
      trocar_senha: false;
      nome: string;
      status: 'antes' | 'durante' | 'depois';
      hoje: string;
      semana_atual: string | null;
      semanas: Semana[];
      atualizado_em: string | null;
      regras: Regras;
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

export function dataCurta(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

// Horário da última carga no fuso de Ji-Paraná (UTC-4, sem horário de verão)
export function horaJipa(isoUtc: string | null): string | null {
  if (!isoUtc) return null;
  const t = new Date(isoUtc);
  if (Number.isNaN(t.getTime())) return null;
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Porto_Velho',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(t).replace(',', ' às');
}

function plural(n: number, um: string, varios: string): string {
  return n === 1 ? um : varios;
}

export type Mensagem = { titulo: string; texto: string };

// Textos combinados por nível (documento "Campanha Taxa Zero — definições do MVP")
export function mensagemDaSemana(s: Pick<Semana, 'corridas' | 'taxa' | 'bonus'>, r: Regras): Mensagem {
  const x = s.corridas;
  const w = Number(s.taxa) || 0;
  if (x >= r.meta_diamante) {
    const b = Number(s.bonus) || r.bonus_corrida * x;
    return {
      titulo: 'Você é Diamante!',
      texto:
        `Você já garantiu ${reais(w)} em taxas + ${reais(b)} de bônus = ${reais(w + b)}. ` +
        `Agora, cada corrida que você fizer, você leva a taxa e mais ${reais(r.bonus_corrida)}!`,
    };
  }
  if (x >= r.meta_ouro) {
    const faltam = r.meta_diamante - x;
    const minimoBonus = r.bonus_corrida * r.meta_diamante;
    return {
      titulo: 'Você é Ouro!',
      texto:
        `Você já garantiu ${reais(w)}. ` +
        `${plural(faltam, 'Falta', 'Faltam')} ${faltam} ${plural(faltam, 'corrida', 'corridas')} para chegar no Diamante, ` +
        `em que você ganha mais ${reais(r.bonus_corrida)} por corrida feita. ` +
        `No Diamante você ganha a partir de ${reais(w + minimoBonus)}.`,
    };
  }
  const faltam = r.meta_ouro - x;
  return {
    titulo: x === 0 ? 'Bora começar a semana!' : 'Rumo ao Ouro',
    texto:
      `${x} ${plural(x, 'corrida feita', 'corridas feitas')}. ` +
      `${plural(faltam, 'Falta', 'Faltam')} ${faltam} para chegar no Ouro. ` +
      `No nível Ouro você garante ${reais(w)}.`,
  };
}

export function nivelDe(corridas: number, r: Regras): Nivel {
  if (corridas >= r.meta_diamante) return 'diamante';
  if (corridas >= r.meta_ouro) return 'ouro';
  return 'sem_nivel';
}

// Progresso da barra (0 a 1), com o Diamante no fim da barra
export function progresso(corridas: number, r: Regras): number {
  return Math.max(0, Math.min(1, corridas / r.meta_diamante));
}

export function semanaAtual(c: Extract<Campanha, { trocar_senha: false }>): Semana | null {
  if (!c.semana_atual) return null;
  return (
    c.semanas.find((s) => s.inicio === c.semana_atual) ?? {
      inicio: c.semana_atual,
      fim: c.semana_atual,
      corridas: 0,
      taxa: 0,
      bonus: 0,
      garantido: 0,
      nivel: 'sem_nivel',
    }
  );
}

export type Corrida = {
  request_id: number;
  quando: string; // hora local de Ji-Paraná em que a corrida terminou (AAAA-MM-DDTHH:MM:SS)
  forma: string;
  valor: number;
  taxa: number | null; // null quando não conta
  conta: boolean;
  motivo: 'frota' | 'sem_repasse' | null;
};

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// "Seg, 21/12" a partir de "2026-12-21T07:40:00" (sem conversão de fuso: já está no horário de Ji-Paraná)
export function diaDaCorrida(quando: string): string {
  const [data] = quando.split(/[T ]/);
  const [a, m, d] = data.split('-').map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return `${DIAS[dia]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export function horaDaCorrida(quando: string): string {
  return (quando.split(/[T ]/)[1] ?? '').slice(0, 5);
}

export function agruparPorDia(corridas: Corrida[]): { dia: string; corridas: Corrida[] }[] {
  const grupos: { dia: string; corridas: Corrida[] }[] = [];
  for (const c of corridas) {
    const dia = diaDaCorrida(c.quando);
    const g = grupos.at(-1);
    if (g && g.dia === dia) g.corridas.push(c);
    else grupos.push({ dia, corridas: [c] });
  }
  return grupos;
}

// Resultado de uma semana já encerrada
export function resultadoDaSemana(s: Pick<Semana, 'corridas' | 'taxa' | 'bonus'>, r: Regras): Mensagem {
  const x = s.corridas;
  const w = Number(s.taxa) || 0;
  const b = Number(s.bonus) || 0;
  if (x >= r.meta_diamante) {
    return {
      titulo: 'Semana fechada no Diamante!',
      texto: `Você ganhou ${reais(w)} em taxas de volta + ${reais(b)} de bônus = ${reais(w + b)}.`,
    };
  }
  if (x >= r.meta_ouro) {
    const faltaram = r.meta_diamante - x;
    return {
      titulo: 'Semana fechada no Ouro!',
      texto: `Você ganhou ${reais(w)} em taxas de volta. ${plural(faltaram, 'Faltou', 'Faltaram')} ${faltaram} ${plural(faltaram, 'corrida', 'corridas')} para o Diamante.`,
    };
  }
  const faltaram = r.meta_ouro - x;
  return {
    titulo: 'Semana fechada sem nível',
    texto:
      x === 0
        ? 'Nenhuma corrida contou nesta semana.'
        : `Você fez ${x} ${plural(x, 'corrida', 'corridas')} e ${plural(faltaram, 'faltou', 'faltaram')} ${faltaram} para o Ouro. As taxas (${reais(w)}) foram cobradas normalmente.`,
  };
}

export function validarNovaSenha(senha: string, confirmacao: string, cpf: string): string | null {
  if (senha.length < 6) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (soDigitos(senha) === soDigitos(cpf) && soDigitos(senha).length === 11) return 'A senha não pode ser o seu CPF.';
  if (senha !== confirmacao) return 'As duas senhas não são iguais.';
  return null;
}
