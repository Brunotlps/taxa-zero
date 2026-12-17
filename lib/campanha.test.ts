import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mensagemDaSemana,
  mascararCpf,
  emailDoCpf,
  validarNovaSenha,
  progresso,
  horaJipa,
  diaDaCorrida,
  horaDaCorrida,
  resultadoDaSemana,
  type Regras,
} from './campanha.ts';

const r: Regras = { inicio: '2026-12-21', fim: '2027-01-31', meta_ouro: 10, meta_diamante: 15, bonus_corrida: 2 };

test('sem nível: corridas feitas, faltam para o Ouro e quanto garante', () => {
  const m = mensagemDaSemana({ corridas: 7, taxa: 21.5, bonus: 0 }, r);
  assert.equal(m.texto, '7 corridas feitas. Faltam 3 para chegar no Ouro. No nível Ouro você garante R$ 21,50.');
});

test('sem nível: singular', () => {
  const m = mensagemDaSemana({ corridas: 1, taxa: 3, bonus: 0 }, r);
  assert.match(m.texto, /^1 corrida feita\. Faltam 9 /);
  const n = mensagemDaSemana({ corridas: 9, taxa: 30, bonus: 0 }, r);
  assert.match(n.texto, /Falta 1 para chegar no Ouro/);
});

test('Ouro: garantido, faltam para o Diamante e a partir de W + 30', () => {
  const m = mensagemDaSemana({ corridas: 12, taxa: 40, bonus: 0 }, r);
  assert.equal(
    m.texto,
    'Você já garantiu R$ 40,00. Faltam 3 corridas para chegar no Diamante, em que você ganha mais R$ 2,00 por corrida feita. No Diamante você ganha a partir de R$ 70,00.',
  );
});

test('Diamante: taxas + bônus = total', () => {
  const m = mensagemDaSemana({ corridas: 16, taxa: 50, bonus: 32 }, r);
  assert.equal(
    m.texto,
    'Você já garantiu R$ 50,00 em taxas + R$ 32,00 de bônus = R$ 82,00. Agora, cada corrida que você fizer, você leva a taxa e mais R$ 2,00!',
  );
});

test('limites exatos de nível', () => {
  assert.equal(mensagemDaSemana({ corridas: 10, taxa: 1, bonus: 0 }, r).titulo, 'Você é Ouro!');
  assert.equal(mensagemDaSemana({ corridas: 15, taxa: 1, bonus: 30 }, r).titulo, 'Você é Diamante!');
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
  assert.equal(diaDaCorrida('2026-12-21T07:40:00'), 'Seg, 21/12');
  assert.equal(diaDaCorrida('2027-01-03 23:59:00'), 'Dom, 03/01');
  assert.equal(horaDaCorrida('2026-12-21T07:40:00'), '07:40');
});

test('resultado de semana encerrada', () => {
  assert.equal(resultadoDaSemana({ corridas: 16, taxa: 56.76, bonus: 32 }, r).texto, 'Você ganhou R$ 56,76 em taxas de volta + R$ 32,00 de bônus = R$ 88,76.');
  assert.equal(resultadoDaSemana({ corridas: 14, taxa: 40, bonus: 0 }, r).texto, 'Você ganhou R$ 40,00 em taxas de volta. Faltou 1 corrida para o Diamante.');
  assert.equal(
    resultadoDaSemana({ corridas: 8, taxa: 25, bonus: 0 }, r).texto,
    'Você fez 8 corridas e faltaram 2 para o Ouro. As taxas (R$ 25,00) foram cobradas normalmente.',
  );
});

test('progresso e hora de Ji-Paraná', () => {
  assert.equal(progresso(0, r), 0);
  assert.equal(progresso(20, r), 1);
  assert.equal(horaJipa('2026-12-17T12:47:39.86+00:00'), '17/12 às 08:47');
});
