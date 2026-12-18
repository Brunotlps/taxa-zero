// Cria um admin da Taxa Zero (entra em /admin e simula a tela de qualquer motorista cadastrado).
// O login é o mesmo do Dash-Showfair (mesmo Supabase), então a senha vale para os dois.
//
// - E-mail novo: cria o login com uma senha gerada aqui (mostrada uma vez no terminal);
//   no primeiro acesso ao /admin ele troca por uma senha dele.
// - E-mail que já tem login (ex.: usuário do painel): só dá o acesso de admin e NÃO troca a senha;
//   ele entra no /admin com a senha que já usa.
// - Com --nova-senha: gera uma senha nova para um login que já existe (ex.: esqueceu a senha);
//   ela passa a valer também no painel, e no próximo acesso ao /admin ele troca de novo.
//
// Uso: node --env-file=.env.prod scripts/criar-admin.mjs <email> [--nova-senha]

import { conferirChave } from './conferir-chave.mjs';
import { randomBytes } from 'node:crypto';

const URL_PADRAO = 'https://tjxixmarxbjxtkyatgpi.supabase.co'; // Dash-Showfair (produção)
const url = (process.env.SUPABASE_URL || URL_PADRAO).replace(/\/$/, '');
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
const args = process.argv.slice(2);
const novaSenha = args.includes('--nova-senha');
const email = (args.find((a) => !a.startsWith('--')) || '').trim().toLowerCase();
if (!chave) { console.error('Falta SUPABASE_SERVICE_ROLE_KEY no .env.prod.'); process.exit(1); }
conferirChave(url, chave);
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('Passe o e-mail do admin. Ex.: node --env-file=.env.prod scripts/criar-admin.mjs nome@empresa.com'); process.exit(1); }

const h = { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' };
const senha = randomBytes(9).toString('base64url');

async function acharUsuario(email) {
  for (let pagina = 1; pagina < 50; pagina++) {
    const r = await fetch(`${url}/auth/v1/admin/users?page=${pagina}&per_page=200`, { headers: h });
    if (!r.ok) throw new Error(`Auth: ${r.status} ${await r.text()}`);
    const { users } = await r.json();
    const u = users.find((x) => (x.email || '').toLowerCase() === email);
    if (u) return u;
    if (users.length < 200) return null;
  }
  return null;
}

let usuario = await acharUsuario(email);
let senhaGerada = true;
if (usuario && novaSenha) {
  const r = await fetch(`${url}/auth/v1/admin/users/${usuario.id}`, { method: 'PUT', headers: h, body: JSON.stringify({ password: senha }) });
  if (!r.ok) throw new Error(`Auth: ${r.status} ${await r.text()}`);
  console.log('Senha nova gerada. Ela também passa a valer no Dash-Showfair.');
} else if (usuario) {
  senhaGerada = false;
  console.log('Esse e-mail já tinha login: a senha NÃO foi trocada (é a mesma do Dash-Showfair).');
} else {
  const r = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: h,
    body: JSON.stringify({ email, password: senha, email_confirm: true, app_metadata: { taxa_zero_admin: true } }),
  });
  usuario = await r.json();
  if (!r.ok) throw new Error(`Auth: ${r.status} ${usuario.msg || usuario.message}`);
  console.log('Admin criado.');
}

const reg = await fetch(`${url}/rest/v1/rpc/taxa_zero_admin_registrar_admin`, {
  method: 'POST',
  headers: h,
  body: JSON.stringify({ p_user_id: usuario.id, p_email: email, p_trocar_senha: senhaGerada }),
});
if (!reg.ok) throw new Error(`Registro: ${reg.status} ${await reg.text()}`);

console.log(`Projeto: ${url}`);
if (senhaGerada) {
  console.log(`Entre em /admin com ${email} e a senha: ${senha}`);
  console.log('No primeiro acesso, o /admin pede para trocar essa senha.');
} else {
  console.log(`${email} agora é admin: entra em /admin com a senha que já usa no Dash-Showfair.`);
  console.log('Se ele esqueceu a senha, rode de novo com --nova-senha.');
}
