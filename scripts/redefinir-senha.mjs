// "Esqueci a senha": volta a senha do motorista para o CPF e obriga a troca no próximo acesso.
//
// Uso (na raiz do projeto):
//   node --env-file=.env.prod scripts/redefinir-senha.mjs <provider_id>
//
// .env.prod: SUPABASE_SERVICE_ROLE_KEY (obrigatória) e SUPABASE_URL (opcional; padrão = Dash-Showfair, produção).

import { conferirChave } from './conferir-chave.mjs';
const URL_PADRAO = 'https://tjxixmarxbjxtkyatgpi.supabase.co'; // Dash-Showfair (produção)
const url = (process.env.SUPABASE_URL || URL_PADRAO).replace(/\/$/, '');
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
const providerId = Number(process.argv[2]);

if (!chave) { console.error('Falta SUPABASE_SERVICE_ROLE_KEY no .env.prod.'); process.exit(1); }
conferirChave(url, chave);
if (!Number.isInteger(providerId)) { console.error('Passe o provider_id do motorista. Ex.: node --env-file=.env.prod scripts/redefinir-senha.mjs 124'); process.exit(1); }

const h = { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' };

const r = await fetch(`${url}/rest/v1/rpc/taxa_zero_admin_resetar`, { method: 'POST', headers: h, body: JSON.stringify({ p_provider_id: providerId }) });
if (!r.ok) { console.error(`Erro: ${r.status} ${await r.text()}`); process.exit(1); }
const [m] = await r.json();
if (!m) { console.error(`O motorista ${providerId} não tem login na campanha.`); process.exit(1); }

const u = await fetch(`${url}/auth/v1/admin/users/${m.user_id}`, { method: 'PUT', headers: h, body: JSON.stringify({ password: m.cpf }) });
if (!u.ok) { console.error(`Erro ao redefinir no Auth: ${u.status} ${await u.text()}`); process.exit(1); }

console.log(`Projeto: ${url}`);
console.log(`Senha do motorista ${providerId} voltou a ser o CPF. No próximo acesso ele cria uma senha nova.`);
