# Taxa Zero · Showfair 

Site da campanha Taxa Zero (21/12/2026 a 31/01/2027): o motorista parceiro de Ji-Paraná entra com o CPF e acompanha as corridas da semana, o nível (Ouro com 10 corridas, Diamante com 15) e quanto já garantiu. O `/admin` simula a tela de qualquer motorista e volta a senha de um motorista para o CPF.

Regras completas: documento "Campanha Taxa Zero — como funciona".

## Como funciona

- **Front:** Next.js (App Router), só no navegador, falando direto com o Supabase pela chave publicável.
- **Dados:** schema `taxa_zero` no Supabase do painel, **Dash-Showfair** (`tjxixmarxbjxtkyatgpi`, produção). Não há mais ambiente DEV: os testes usam o motorista de teste, cujas corridas são simuladas e não tocam os dados reais.
- **Apuração:** lê `staging.d01_corridas`, alimentada a cada 30 min pelo job existente. Corridas de turno pago (carro da frota ou diária) não contam e não aparecem na lista do motorista. Tudo que o site lê passa por funções `public.taxa_zero_*` com RLS e checagem de quem está logado.
- **Migrações:** `supabase/migrations/`, em ordem.

## Rodar no computador

```bash
npm install
npm run dev        # http://localhost:3000 e http://localhost:3000/admin
npm test           # testes das regras de texto
```

`.env.local` (público, vai para o navegador):

```
NEXT_PUBLIC_SUPABASE_URL=https://tjxixmarxbjxtkyatgpi.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_wk-USNDWE-pFPhmEUA-bDw_Q1x5Mkj_
```

`.env.prod` (secreto, só para os scripts; nunca no Git nem na Vercel):

```
SUPABASE_URL=https://tjxixmarxbjxtkyatgpi.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role do Dash-Showfair>
```

## Scripts de operação (usam a chave service_role do `.env.prod`)

| Comando | O que faz |
| --- | --- |
| `npm run cadastrar -- <csv> [<csv>]` | Mostra quem seria cadastrado (aprovado + corrida como parceiro ou cadastro nos últimos 21 dias). Com `--aplicar` no fim, cria os logins. Pode rodar toda semana: quem já tem login não é tocado. |
| `npm run redefinir-senha -- <provider_id>` | "Esqueci a senha": volta a senha para o CPF e obriga a troca no próximo acesso. O mesmo dá para fazer no `/admin`. |
| `npm run criar-admin -- <email>` | Dá acesso ao `/admin`. E-mail novo: cria o login com senha gerada (aparece uma vez no terminal) e o `/admin` pede para trocar no primeiro acesso. E-mail que já tem login (ex.: do Dash-Showfair): só dá o acesso, sem trocar a senha. Com `--nova-senha` gera senha nova para quem esqueceu. O login e a senha são os mesmos do Dash-Showfair. |
| `npm run criar-teste` | Cria ou volta ao início o motorista de teste (CPF 111.444.777-35, "hoje" em 30/12/2026): semana de 21/12 fechada no Diamante, semana de 28/12 em andamento, e corridas de turno pago nas duas, que não devem aparecer. |

Os comandos com `:prod` (`cadastrar:prod` etc.) continuam valendo e fazem o mesmo. Os scripts param se a chave não for do mesmo projeto da URL.

Os CSVs saem do editor SQL do ConsoleAI e têm CPF: não ficam no repositório (apague depois de usar).

## Deploy (Vercel)

Um projeto, ligado a este repositório. Produção sai da branch `main`:

| Ambiente Vercel | Branch | `NEXT_PUBLIC_SUPABASE_URL` | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| --- | --- | --- | --- |
| Production | `main` | `https://tjxixmarxbjxtkyatgpi.supabase.co` | `sb_publishable_wk-USNDWE-pFPhmEUA-bDw_Q1x5Mkj_` |

A chave `service_role` nunca vai para a Vercel.

*-*
