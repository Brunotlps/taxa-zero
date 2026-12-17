-- Campanha Taxa Zero (MVP): cadastro de motoristas, apuração semanal e funções do site
-- Aplicada no dashshowfair-dev (pfyeahuswicxtouexrvv) em 17/12/2026. Ainda não aplicada no Dash-Showfair (produção).
create schema taxa_zero;
revoke all on schema taxa_zero from public, anon, authenticated;
grant usage on schema taxa_zero to authenticated;

-- Parâmetros da campanha (uma linha)
create table taxa_zero.parametros (
  id int primary key default 1 check (id = 1),
  inicio date not null,
  fim date not null,
  taxa_pct numeric not null,
  meta_ouro int not null,
  meta_diamante int not null,
  bonus_corrida numeric not null
);
insert into taxa_zero.parametros values (1, '2026-12-21', '2027-01-31', 0.205, 10, 15, 2);
comment on table taxa_zero.parametros is 'Regras da campanha Taxa Zero: período (datas de Ji-Paraná), taxa padrão, metas Ouro/Diamante e bônus por corrida.';

-- Motoristas que podem entrar (vindos do CSV)
create table taxa_zero.motoristas (
  provider_id int primary key,
  nome text not null,
  cpf text not null unique check (cpf ~ '^[0-9]{11}$'),
  user_id uuid unique references auth.users(id) on delete set null,
  trocar_senha boolean not null default true,
  criado_em timestamptz not null default now()
);
comment on table taxa_zero.motoristas is 'Motoristas cadastrados na campanha Taxa Zero (CSV do ConsoleAI). user_id = login no Supabase Auth; trocar_senha = ainda não trocou a senha inicial (CPF).';

-- Motoristas que nunca entram (central e contas internas/teste)
create table taxa_zero.excluidos (provider_id int primary key, motivo text not null);
insert into taxa_zero.excluidos values
  (83,'central'),(89,'central'),
  (71,'interno/teste'),(72,'interno/teste'),(78,'interno/teste'),(79,'interno/teste'),
  (80,'interno/teste'),(96,'interno/teste'),(97,'interno/teste');

alter table taxa_zero.parametros enable row level security;
alter table taxa_zero.motoristas enable row level security;
alter table taxa_zero.excluidos enable row level security;
create policy admin_tudo on taxa_zero.parametros for all to authenticated using ((select public.eh_admin())) with check ((select public.eh_admin()));
create policy admin_tudo on taxa_zero.motoristas for all to authenticated using ((select public.eh_admin())) with check ((select public.eh_admin()));
create policy admin_tudo on taxa_zero.excluidos for all to authenticated using ((select public.eh_admin())) with check ((select public.eh_admin()));
grant select, insert, update, delete on taxa_zero.parametros, taxa_zero.motoristas, taxa_zero.excluidos to authenticated;

-- Uma linha por corrida concluída no período, com motivo de exclusão e taxa
create view taxa_zero.corridas with (security_invoker = true) as
select
  c.request_id,
  c.provider_id,
  c.fim_local,
  date_trunc('week', c.fim_local)::date as semana_inicio,
  c.payment_mode,
  c.cupom,
  c.desconto_cupom,
  c.gmv_cheio,
  c.cobrado_passageiro,
  c.repasse,
  case
    when c.frota_dedicada = 1 then 'frota'
    when coalesce(c.repasse, 0) = 0 then 'sem_repasse'
  end as motivo_exclusao,
  case
    when c.frota_dedicada = 1 or coalesce(c.repasse, 0) = 0 then null
    when c.cupom is not null and c.cupom <> '' and coalesce(c.desconto_cupom, 0) = 0
      then round(p.taxa_pct * c.gmv_cheio, 2)
    when c.payment_mode in (1, 9)
      then greatest(c.cobrado_passageiro + coalesce(c.desconto_cupom, 0) - c.repasse, 0)
    else round(p.taxa_pct * c.gmv_cheio, 2)
  end as taxa
from staging.d01_corridas c
cross join taxa_zero.parametros p
where c.resultado = 'concluida'
  and c.fim_local >= p.inicio
  and c.fim_local < p.fim + 1
  and c.provider_id not in (select provider_id from taxa_zero.excluidos);
comment on view taxa_zero.corridas is 'Corridas concluídas da campanha. motivo_exclusao: frota (frota_dedicada=1) ou sem_repasse (carro próprio com diária); taxa só nas que contam.';

-- Uma linha por motorista e semana
create view taxa_zero.semanas with (security_invoker = true) as
with s as (
  select provider_id, semana_inicio,
    count(*) filter (where motivo_exclusao is null) as corridas,
    count(*) filter (where motivo_exclusao = 'frota') as excluidas_frota,
    count(*) filter (where motivo_exclusao = 'sem_repasse') as excluidas_sem_repasse,
    coalesce(sum(taxa), 0) as taxa
  from taxa_zero.corridas
  group by 1, 2
)
select s.*,
  case when s.corridas >= p.meta_diamante then 'diamante'
       when s.corridas >= p.meta_ouro then 'ouro'
       else 'sem_nivel' end as nivel,
  case when s.corridas >= p.meta_diamante then p.bonus_corrida * s.corridas else 0 end as bonus,
  case when s.corridas >= p.meta_ouro then s.taxa else 0 end
    + case when s.corridas >= p.meta_diamante then p.bonus_corrida * s.corridas else 0 end as garantido
from s cross join taxa_zero.parametros p;

-- Conferência para admin: motorista, semana, corridas excluídas e motivo
create view taxa_zero.conferencia with (security_invoker = true) as
select m.nome, s.*
from taxa_zero.semanas s
left join taxa_zero.motoristas m using (provider_id)
order by s.semana_inicio desc, s.corridas desc;
grant select on taxa_zero.corridas, taxa_zero.semanas, taxa_zero.conferencia to authenticated;

-- Função do site: dados do motorista logado
create function public.taxa_zero_minha_campanha()
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m taxa_zero.motoristas;
  p taxa_zero.parametros;
  hoje date := (now() at time zone 'America/Porto_Velho')::date;
  v_status text;
  v_semanas json;
begin
  select * into m from taxa_zero.motoristas where user_id = auth.uid();
  if not found then
    raise exception 'nao_cadastrado' using errcode = '42501';
  end if;
  if m.trocar_senha then
    return json_build_object('trocar_senha', true);
  end if;

  select * into p from taxa_zero.parametros;
  v_status := case when hoje < p.inicio then 'antes' when hoje > p.fim then 'depois' else 'durante' end;

  select json_agg(json_build_object(
           'inicio', g.inicio,
           'fim', g.inicio + 6,
           'corridas', coalesce(s.corridas, 0),
           'taxa', coalesce(s.taxa, 0),
           'bonus', coalesce(s.bonus, 0),
           'garantido', coalesce(s.garantido, 0),
           'nivel', coalesce(s.nivel, 'sem_nivel')
         ) order by g.inicio)
    into v_semanas
  from (select d::date as inicio from generate_series(p.inicio, p.fim, interval '7 days') d) g
  left join taxa_zero.semanas s on s.provider_id = m.provider_id and s.semana_inicio = g.inicio
  where g.inicio <= hoje or v_status = 'antes';

  return json_build_object(
    'trocar_senha', false,
    'nome', split_part(initcap(m.nome), ' ', 1),
    'status', v_status,
    'hoje', hoje,
    'semana_atual', case when v_status = 'durante' then date_trunc('week', hoje)::date end,
    'semanas', coalesce(v_semanas, '[]'::json),
    'atualizado_em', (select max(carregado_em) from raw.cargas where recurso = 'd01'),
    'regras', json_build_object('inicio', p.inicio, 'fim', p.fim, 'meta_ouro', p.meta_ouro,
                                'meta_diamante', p.meta_diamante, 'bonus_corrida', p.bonus_corrida)
  );
end;
$$;

-- Função do site: marca que o motorista já trocou a senha inicial
create function public.taxa_zero_senha_trocada()
returns void
language sql
security definer
set search_path = ''
as $$
  update taxa_zero.motoristas set trocar_senha = false where user_id = auth.uid();
$$;

revoke all on function public.taxa_zero_minha_campanha() from public, anon;
revoke all on function public.taxa_zero_senha_trocada() from public, anon;
grant execute on function public.taxa_zero_minha_campanha() to authenticated;
grant execute on function public.taxa_zero_senha_trocada() to authenticated;
