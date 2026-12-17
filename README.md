# Taxa Zero · Showfair

Site da campanha Taxa Zero (21/12/2026 a 31/01/2027): o motorista parceiro de Ji-Paraná entra com o CPF e acompanha as corridas da semana, o nível (Ouro com 10 corridas, Diamante com 15) e quanto já garantiu. O `/admin` simula a tela de qualquer motorista.

Regras completas: documento "Campanha Taxa Zero — como funciona".

## Como funciona

- **Front:** Next.js (App Router), só no navegador, falando direto com o Supabase pela chave publicável.
- **Dados:** schema `taxa_zero` no Supabase do painel (Dash-Showfair). A apuração lê `staging.d01_corridas`, alimentada a cada 30 min pelo job existente. Tudo que o site lê passa por funções `public.taxa_zero_*` com RLS e checagem de quem está logado.
- **Migrações:** `supabase/migrations/`, em ordem.

| Ambiente | Supabase | Uso |
| --- | --- | --- |
| DEV | dashshowfair-dev (`pfyeahuswicxtouexrvv`) | testes, motorista de teste (CPF 111.444.777-35) |
| PROD | Dash-Showfair (`tjxixmarxbjxtkyatgpi`) | motoristas reais |

## Rodar no computador

```bash
npm install
npm run dev        # http://localhost:3000 e http://localhost:3000/admin
npm test           # testes das regras de texto
```

`.env.local` (público, vai para o navegador):

```
NEXT_PUBLIC_SUPABASE_URL=https://<projeto>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

`.env` (secreto, só para os scripts; nunca no Git nem na Vercel):

```
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_URL=https://<projeto>.supabase.co   # sem ela, os scripts usam o DEV
```

## Scripts de operação (usam a chave service_role do `.env`)

| Comando | O que faz |
| --- | --- |
| `npm run cadastrar -- <csv> [<csv>]` | Mostra quem seria cadastrado (aprovado + corrida ou cadastro nos últimos 21 dias). Com `--aplicar` no fim, cria os logins. Pode rodar toda semana: quem já tem login não é tocado. |
| `npm run redefinir-senha -- <provider_id>` | "Esqueci a senha": volta a senha para o CPF e obriga a troca no próximo acesso. |
| `npm run criar-admin -- <email>` | Cria um admin do `/admin` (ou gera senha nova). A senha aparece uma vez no terminal. |
| `npm run criar-teste` | Só no DEV: cria ou reinicia o motorista de teste. |

Os CSVs saem do editor SQL do ConsoleAI e têm CPF: não ficam no repositório.
