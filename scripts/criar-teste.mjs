// Cria (ou volta ao início) o motorista de teste da Taxa Zero.
// CPF 111.444.777-35 (CPF de teste, válido só no formato), senha inicial = CPF, "hoje" simulado em 30/12/2026.
// As corridas dele ficam em taxa_zero.corridas_teste (provider_id -1) e nunca tocam os dados reais.
//
// Uso: node --env-file=.env.prod scripts/criar-teste.mjs

import { conferirChave } from './conferir-chave.mjs';
const URL_PADRAO = 'https://tjxixmarxbjxtkyatgpi.supabase.co'; // Dash-Showfair (produção)
const url = (process.env.SUPABASE_URL || URL_PADRAO).replace(/\/$/, '');
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!chave) { console.error('Falta SUPABASE_SERVICE_ROLE_KEY no .env.prod.'); process.exit(1); }
conferirChave(url, chave);

// "hoje" em 30/12: a semana de 21/12 já fechou (16 corridas, Diamante) e a de 28/12 está em andamento (5 corridas).
// Cada semana tem também 3 corridas de turno pago (frota e diária), que não aparecem na lista nem contam.
const TESTE = { provider_id: -1, nome: 'Motorista Teste', cpf: '11144477735', hoje: '2026-12-30' };
const h = { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' };

async function rpc(nome, corpo) {
  const r = await fetch(`${url}/rest/v1/rpc/${nome}`, { method: 'POST', headers: h, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error(`${nome}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

const cadastrados = await rpc('taxa_zero_admin_cadastrados', {});
const existente = cadastrados.find((c) => c.provider_id === TESTE.provider_id)?.user_id;

if (existente) {
  await rpc('taxa_zero_admin_resetar', { p_provider_id: TESTE.provider_id });
  const u = await fetch(`${url}/auth/v1/admin/users/${existente}`, { method: 'PUT', headers: h, body: JSON.stringify({ password: TESTE.cpf }) });
  if (!u.ok) throw new Error(`Auth: ${u.status} ${await u.text()}`);
  console.log('Motorista de teste já existia: senha voltou a ser o CPF.');
} else {
  const r = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: h,
    body: JSON.stringify({
      email: `${TESTE.cpf}@motorista.taxazero.invalid`,
      password: TESTE.cpf,
      email_confirm: true,
      app_metadata: { taxa_zero: true, provider_id: TESTE.provider_id, teste: true },
    }),
  });
  const corpo = await r.json();
  if (!r.ok) throw new Error(`Auth: ${r.status} ${corpo.msg || corpo.message}`);
  await rpc('taxa_zero_admin_registrar', { p_provider_id: TESTE.provider_id, p_nome: TESTE.nome, p_cpf: TESTE.cpf, p_user_id: corpo.id });
  console.log('Motorista de teste criado.');
}
await rpc('taxa_zero_admin_marcar_teste', { p_provider_id: TESTE.provider_id, p_hoje_simulado: TESTE.hoje });
await rpc('taxa_zero_admin_semear_teste', {});
console.log('Corridas simuladas recriadas e termo volta a pedir aceite.');

console.log(`Projeto: ${url}`);
console.log('Login: CPF 111.444.777-35 · senha 11144477735 (no primeiro acesso, pede uma senha nova)');
console.log(`"Hoje" simulado: ${TESTE.hoje}`);
