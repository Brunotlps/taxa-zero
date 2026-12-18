// Cadastra os motoristas ativos da campanha Taxa Zero e cria o login de cada um no Supabase Auth.
//
// Ativo = status APROVADO (15) e, nos últimos N dias (padrão 21), pelo menos 1 corrida como parceiro
// (fora frota e diária) ou cadastro feito no app.
//
// Uso (na raiz do projeto):
//   node --env-file=.env.prod scripts/cadastrar-motoristas.mjs <csv> [<csv> ...]            -> só mostra o que faria
//   node --env-file=.env.prod scripts/cadastrar-motoristas.mjs <csv> [<csv> ...] --aplicar  -> cria os logins
//
// Os CSVs vêm do editor SQL do ConsoleAI e são juntados por provider_id. Juntos precisam ter:
// provider_id, nome, cpf, status_id, cadastro_local_jipa.
// Pode rodar de novo quando quiser: quem já tem login não é tocado.
//
// .env.prod: SUPABASE_SERVICE_ROLE_KEY (obrigatória) e SUPABASE_URL (opcional; padrão = Dash-Showfair, produção).

import { conferirChave } from './conferir-chave.mjs';
import { readFileSync } from 'node:fs';

const URL_PADRAO = 'https://tjxixmarxbjxtkyatgpi.supabase.co'; // Dash-Showfair (produção)
export const DOMINIO_LOGIN = 'motorista.taxazero.invalid'; // .invalid nunca recebe e-mail (RFC 2606)
const STATUS_APROVADO = '15';

const args = process.argv.slice(2);
const aplicar = args.includes('--aplicar');
const dias = Number((args.find((a) => a.startsWith('--dias=')) ?? '--dias=21').split('=')[1]);
const arquivos = args.filter((a) => !a.startsWith('--'));

const url = (process.env.SUPABASE_URL || URL_PADRAO).replace(/\/$/, '');
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!chave) sair('Falta SUPABASE_SERVICE_ROLE_KEY no .env.prod (rode com npm run cadastrar -- ...).');
conferirChave(url, chave);
if (!arquivos.length) sair('Passe pelo menos um CSV.');

// ---------- CSV ----------
function lerCsv(caminho) {
  const texto = readFileSync(caminho, 'utf8').replace(/^\uFEFF/, '');
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',' || c === ';') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.some((v) => v !== '')) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((v) => v !== '')) linhas.push(linha);
  const [cab, ...resto] = linhas;
  return resto.map((l) => Object.fromEntries(cab.map((k, i) => [k.trim(), (l[i] ?? '').trim()])));
}

function cpfValido(c) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1{10}$/.test(c)) return false;
  for (const n of [9, 10]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    if (((s * 10) % 11) % 10 !== Number(c[n])) return false;
  }
  return true;
}

// ---------- Supabase ----------
const cabecalhos = { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' };

async function rpc(nome, corpo = {}) {
  const r = await fetch(`${url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: cabecalhos, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`${nome}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function criarLogin(m) {
  const r = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: cabecalhos,
    body: JSON.stringify({
      email: `${m.cpf}@${DOMINIO_LOGIN}`,
      password: m.cpf,
      email_confirm: true,
      app_metadata: { taxa_zero: true, provider_id: Number(m.provider_id) },
    }),
  });
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`login ${m.provider_id}: ${r.status} ${corpo.msg || corpo.message || corpo.error_code || ''}`);
  return corpo.id;
}

function sair(msg) { console.error(msg); process.exit(1); }

// ---------- principal ----------
const porId = new Map();
for (const arq of arquivos) {
  for (const linha of lerCsv(arq)) {
    if (!linha.provider_id) continue;
    porId.set(linha.provider_id, { ...(porId.get(linha.provider_id) ?? {}), ...linha });
  }
}
const motoristas = [...porId.values()];
for (const col of ['provider_id', 'nome', 'cpf', 'status_id', 'cadastro_local_jipa']) {
  if (!motoristas.every((m) => col in m)) sair(`Coluna "${col}" faltando em algum motorista: confira os CSVs.`);
}

const agoraJipa = new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ');
const limite = new Date(Date.now() - 4 * 3600 * 1000 - dias * 86400 * 1000).toISOString().slice(0, 19).replace('T', ' ');

const recentes = new Set((await rpc('taxa_zero_admin_parceiros_recentes', { p_dias: dias })).map((r) => String(r.provider_id)));
const cadastrados = new Map((await rpc('taxa_zero_admin_cadastrados')).map((r) => [String(r.provider_id), r.user_id]));

const plano = { criar: [], jaTem: [], cpfInvalido: [], foraRegraComLogin: [] };
const motivos = { corrida: 0, cadastro: 0 };
for (const m of motoristas) {
  const porCorrida = recentes.has(m.provider_id);
  const porCadastro = m.cadastro_local_jipa >= limite;
  const ativo = m.status_id === STATUS_APROVADO && (porCorrida || porCadastro);
  const temLogin = Boolean(cadastrados.get(m.provider_id));
  if (!ativo) { if (temLogin) plano.foraRegraComLogin.push(m.provider_id); continue; }
  if (porCorrida) motivos.corrida++; else motivos.cadastro++;
  if (temLogin) plano.jaTem.push(m.provider_id);
  else if (!cpfValido(m.cpf)) plano.cpfInvalido.push(m.provider_id);
  else plano.criar.push(m);
}

console.log(`Projeto: ${url}`);
console.log(`Agora em Ji-Paraná: ${agoraJipa} · janela de ${dias} dias desde ${limite}`);
console.log(`Motoristas nos CSVs: ${motoristas.length}`);
console.log(`Ativos: ${motivos.corrida + motivos.cadastro} (${motivos.corrida} por corrida, ${motivos.cadastro} só por cadastro recente)`);
console.log(`Já têm login: ${plano.jaTem.length}`);
console.log(`CPF inválido (não cria): ${plano.cpfInvalido.join(', ') || 'nenhum'}`);
console.log(`Com login mas fora da regra hoje (não mexo): ${plano.foraRegraComLogin.join(', ') || 'nenhum'}`);
console.log(`A criar: ${plano.criar.length} -> ${plano.criar.map((m) => m.provider_id).join(', ') || 'nenhum'}`);

if (!aplicar) {
  console.log('\nNada foi gravado. Rode de novo com --aplicar para criar os logins.');
  process.exit(0);
}

let ok = 0;
const falhas = [];
for (const m of plano.criar) {
  try {
    const userId = await criarLogin(m);
    await rpc('taxa_zero_admin_registrar', { p_provider_id: Number(m.provider_id), p_nome: m.nome, p_cpf: m.cpf, p_user_id: userId });
    ok++;
  } catch (e) {
    falhas.push(e.message);
  }
}
console.log(`\nLogins criados: ${ok} de ${plano.criar.length}`);
if (falhas.length) { console.log('Falhas:'); for (const f of falhas) console.log(`  ${f}`); process.exit(1); }
