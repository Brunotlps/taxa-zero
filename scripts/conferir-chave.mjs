// Trava de segurança dos scripts: a chave secreta tem que ser do mesmo projeto da URL.
// Evita mandar a chave de produção para o DEV (ou o contrário) quando falta SUPABASE_URL no arquivo .env.
const PROJETOS = { tjxixmarxbjxtkyatgpi: 'PRODUÇÃO (Dash-Showfair)', pfyeahuswicxtouexrvv: 'DEV (dashshowfair-dev)' };

export function conferirChave(url, chave) {
  const refUrl = new URL(url).hostname.split('.')[0];
  const partes = (chave || '').split('.');
  if (partes.length === 3) {
    let refChave;
    try { refChave = JSON.parse(Buffer.from(partes[1], 'base64url').toString()).ref; } catch { /* chave em outro formato */ }
    if (refChave && refChave !== refUrl) {
      console.error(`A chave é do projeto ${PROJETOS[refChave] ?? refChave}, mas a URL é ${PROJETOS[refUrl] ?? refUrl}.`);
      console.error('Confira SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no arquivo .env usado. Nada foi feito.');
      process.exit(1);
    }
  }
  console.log(`Projeto: ${PROJETOS[refUrl] ?? refUrl}`);
}
