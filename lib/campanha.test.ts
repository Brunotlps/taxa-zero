import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  falaDaSemana,
  mascararCpf,
  emailDoCpf,
  validarNovaSenha,
  horaJipa,
  momentoJipa,
  diaDaCorrida,
  horaDaCorrida,
  semanasDaCampanha,
  prazoDaSemana,
  agoraPara,
  numerarCorridas,
  type Corrida,
  type Regras,
} from './campanha.ts';

const r: Regras = { inicio: '2026-12-21', fim: '2027-01-31', meta_ouro: 10, meta_diamante: 15, bonus_corrida: 2 };
const texto = (f: { apoio: string[] }) => f.apoio.join('');

test('semana em andamento, sem nível', () => {
  assert.deepEqual(falaDaSemana({ corridas: 0, taxa: 0, bonus: 0 }, r, true).titulo, 'Faça 10 corridas e não pague taxa.');
  const f = falaDaSemana({ corridas: 7, taxa: 21.5, bonus: 0 }, r, true);
  assert.equal(f.titulo, 'Faltam 3 para chegar no Ouro.');
  assert.deepEqual(f.apoio, ['No nível Ouro você garante ', 'R$ 21,50', '.']);
  assert.equal(falaDaSemana({ corridas: 9, taxa: 30, bonus: 0 }, r, true).titulo, 'Falta 1 para chegar no Ouro.');
});

test('semana em andamento, Ouro e Diamante', () => {
  const o = falaDaSemana({ corridas: 12, taxa: 40, bonus: 0 }, r, true);
  assert.equal(o.titulo, 'Você já garantiu R$ 40,00.');
  assert.equal(
    texto(o),
    'Faltam 3 corridas para chegar no Diamante, em que você ganha mais R$ 2,00 por corrida feita. No Diamante você ganha a partir de R$ 70,00.',
  );
  assert.match(texto(falaDaSemana({ corridas: 14, taxa: 40, bonus: 0 }, r, true)), /^Falta 1 corrida para/);
  const d = falaDaSemana({ corridas: 16, taxa: 50, bonus: 32 }, r, true);
  assert.equal(d.titulo, 'Você já garantiu R$ 82,00.');
  assert.equal(texto(d), 'R$ 50,00 em taxas + R$ 32,00 de bônus. Agora, cada corrida que você fizer, você leva a taxa e mais R$ 2,00!');
});

test('semana encerrada', () => {
  assert.equal(texto(falaDaSemana({ corridas: 16, taxa: 56.76, bonus: 32 }, r, false)), 'Você ganhou R$ 88,76: R$ 56,76 em taxas de volta + R$ 32,00 de bônus.');
  assert.equal(falaDaSemana({ corridas: 10, taxa: 30, bonus: 0 }, r, false).titulo, 'Semana fechada no Ouro.');
  assert.equal(
    texto(falaDaSemana({ corridas: 8, taxa: 25, bonus: 0 }, r, false)),
    'Você fez 8 corridas, faltaram 2 para o Ouro. As taxas foram cobradas normalmente.',
  );
  assert.match(texto(falaDaSemana({ corridas: 9, taxa: 25, bonus: 0 }, r, false)), /faltou 1 para o Ouro/);
});

test('as 6 semanas da campanha', () => {
  const s = semanasDaCampanha(r);
  assert.equal(s.length, 6);
  assert.deepEqual(s[1], { n: 2, inicio: '2026-12-28', fim: '2027-01-03' });
  assert.equal(s[5].fim, '2027-01-31');
});

test('prazo até o fim da semana', () => {
  // quinta 14/01/2027 19h30 em Ji-Paraná = 23h30 UTC; fecha segunda 18/01 00:00 (04:00 UTC)
  assert.equal(prazoDaSemana('2027-01-17', Date.UTC(2027, 0, 14, 23, 30)), 'fecha domingo, 23h59 · faltam 3 dias e 4 h');
  assert.equal(prazoDaSemana('2027-01-17', Date.UTC(2027, 0, 18, 1, 0)), 'fecha domingo, 23h59 · faltam 3 h');
  // "hoje" simulado: meio-dia em Ji-Paraná
  assert.equal(agoraPara('2026-12-30', Date.UTC(2026, 11, 17, 15)), Date.UTC(2026, 11, 30, 16));
  assert.equal(agoraPara('2026-12-17', Date.UTC(2026, 11, 17, 15)), Date.UTC(2026, 11, 17, 15));
});

test('CPF: máscara e e-mail interno', () => {
  assert.equal(mascararCpf('05212451256'), '052.124.512-56');
  assert.equal(mascararCpf('0521'), '052.1');
  assert.equal(emailDoCpf('052.124.512-56'), '05212451256@motorista.taxazero.invalid');
});

test('nova senha', () => {
  assert.equal(validarNovaSenha('123', '123', '05212451256'), 'A senha precisa ter pelo menos 6 caracteres.');
  assert.equal(validarNovaSenha('05212451256', '05212451256', '05212451256'), 'A senha não pode ser o seu CPF.');
  assert.equal(validarNovaSenha('abcdef', 'abcdeg', '05212451256'), 'As duas senhas não são iguais.');
  assert.equal(validarNovaSenha('abcdef', 'abcdef', '05212451256'), null);
});

test('dia e hora da corrida, sem mudar de fuso', () => {
  assert.equal(diaDaCorrida('2026-12-21T07:40:00'), 'seg, 21/12');
  assert.equal(diaDaCorrida('2027-01-03 23:59:00'), 'dom, 03/01');
  assert.equal(horaDaCorrida('2026-12-21T07:40:00'), '07:40');
});

test('numeração das corridas que contam, em ordem', () => {
  const c = (id: number, quando: string, conta = true): Corrida => ({ request_id: id, quando, forma: 'Pix', valor: 10, taxa: conta ? 2 : null, conta, motivo: conta ? null : 'frota' });
  const n = numerarCorridas([c(3, '2026-12-22T10:00:00'), c(2, '2026-12-21T12:00:00', false), c(1, '2026-12-21T08:00:00')]);
  assert.equal(n.get(1), 1);
  assert.equal(n.get(3), 2);
  assert.equal(n.has(2), false);
});

test('hora de Ji-Paraná', () => {
  assert.equal(horaJipa('2026-12-17T12:47:39.86+00:00'), '17/12 às 08:47');
  assert.equal(momentoJipa('2027-01-14T23:30:00Z'), '14/01/2027, às 19h30');
});
