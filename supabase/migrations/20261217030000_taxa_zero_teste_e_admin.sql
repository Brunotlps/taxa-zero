-- Campanha Taxa Zero: motorista de teste (corridas simuladas, fora dos dados reais) e admin que simula a tela de um motorista.

-- 1) Motorista de teste e "hoje simulado"
alter table taxa_zero.motoristas
  add column teste boolean not null default false,
  add column hoje_simulado date;
comment on column taxa_zero.motoristas.teste is 'Login de teste: as corridas dele vêm de taxa_zero.corridas_teste.';
comment on column taxa_zero.motoristas.hoje_simulado is 'Se preenchido, a tela usa esta data como "hoje" (só para teste).';

-- Corridas simuladas: mesmas colunas que a apuração lê da staging.d01_corridas. Nunca tocam a staging.
create table taxa_zero.corridas_teste (
  request_id int primary key,
  provider_id int not null,
  resultado text not null default 'concluida',
  fim_local timestamp not null,
  frota_dedicada int not null default 0,
  payment_mode int not null,
  cupom text,
  desconto_cupom numeric not null default 0,
  gmv_cheio numeric not null,
  cobrado_passageiro numeric not null,
  repasse numeric not null
);
comment on table taxa_zero.corridas_teste is 'Corridas simuladas do motorista de teste (provider_id negativo). Só entram na apuração de motoristas marcados como teste.';
alter table taxa_zero.corridas_teste enable row level security;

-- A apuração passa a ler as corridas reais (motoristas não-teste) + as simuladas (só de motoristas teste)
create or replace view taxa_zero.corridas with (security_invoker = true) as
with base as (
  select c.request_id, c.provider_id, c.resultado, c.fim_local, c.frota_dedicada, c.payment_mode,
         c.cupom, c.desconto_cupom, c.gmv_cheio, c.cobrado_passageiro, c.repasse
  from staging.d01_corridas c
  union all
  select t.request_id, t.provider_id, t.resultado, t.fim_local, t.frota_dedicada, t.payment_mode,
         t.cupom, t.desconto_cupom, t.gmv_cheio, t.cobrado_passageiro, t.repasse
  from taxa_zero.corridas_teste t
  where t.provider_id in (select m.provider_id from taxa_zero.motoristas m where m.teste)
)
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
from base c
cross join taxa_zero.parametros p
where c.resultado = 'concluida'
  and c.fim_local >= p.inicio
  and c.fim_local < p.fim + 1
  and c.provider_id not in (select provider_id from taxa_zero.excluidos);

-- 2) Admins da Taxa Zero (além dos admins do painel)
create table taxa_zero.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  criado_em timestamptz not null default now()
);
comment on table taxa_zero.admins is 'Quem pode entrar em /admin no site da Taxa Zero. Os admins do painel (public.eh_admin) também podem.';
alter table taxa_zero.admins enable row level security;

create function taxa_zero.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from taxa_zero.admins a where a.user_id = auth.uid()) or public.eh_admin();
$$;

-- 3) A tela do motorista vira uma função interna, usada pelo motorista e pelo admin
create function taxa_zero.montar_campanha(p_provider_id int, p_hoje date)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m taxa_zero.motoristas;
  p taxa_zero.parametros;
  v_status text;
  v_semanas json;
begin
  select * into m from taxa_zero.motoristas where provider_id = p_provider_id;
  select * into p from taxa_zero.parametros;
  v_status := case when p_hoje < p.inicio then 'antes' when p_hoje > p.fim then 'depois' else 'durante' end;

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
  left join taxa_zero.semanas s on s.provider_id = p_provider_id and s.semana_inicio = g.inicio
  where g.inicio <= p_hoje or v_status = 'antes';

  return json_build_object(
    'trocar_senha', false,
    'nome', split_part(initcap(coalesce(m.nome, 'Motorista')), ' ', 1),
    'status', v_status,
    'hoje', p_hoje,
    'semana_atual', case when v_status = 'durante' then date_trunc('week', p_hoje)::date end,
    'semanas', coalesce(v_semanas, '[]'::json),
    'atualizado_em', (select max(carregado_em) from raw.cargas where recurso = 'd01'),
    'regras', json_build_object('inicio', p.inicio, 'fim', p.fim, 'meta_ouro', p.meta_ouro,
                                'meta_diamante', p.meta_diamante, 'bonus_corrida', p.bonus_corrida)
  );
end;
$$;
revoke all on function taxa_zero.montar_campanha(int, date) from public, anon, authenticated;

create or replace function public.taxa_zero_minha_campanha()
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m taxa_zero.motoristas;
begin
  select * into m from taxa_zero.motoristas where user_id = auth.uid();
  if not found then
    raise exception 'nao_cadastrado' using errcode = '42501';
  end if;
  if m.trocar_senha then
    return json_build_object('trocar_senha', true);
  end if;
  return taxa_zero.montar_campanha(
    m.provider_id,
    coalesce(m.hoje_simulado, (now() at time zone 'America/Porto_Velho')::date)
  );
end;
$$;

-- 4) Funções do /admin
create function public.taxa_zero_sou_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select taxa_zero.eh_admin();
$$;

create function public.taxa_zero_admin_motoristas()
returns table (provider_id int, nome text, tem_login boolean, trocou_senha boolean, teste boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not taxa_zero.eh_admin() then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  return query
    select m.provider_id, m.nome, m.user_id is not null, not m.trocar_senha, m.teste
    from taxa_zero.motoristas m
    order by m.teste desc, m.nome;
end;
$$;

create function public.taxa_zero_admin_ver(p_provider_id int, p_hoje date default null)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  m taxa_zero.motoristas;
begin
  if not taxa_zero.eh_admin() then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  select * into m from taxa_zero.motoristas where provider_id = p_provider_id;
  if not found then
    raise exception 'motorista_nao_cadastrado' using errcode = 'P0002';
  end if;
  return taxa_zero.montar_campanha(
    p_provider_id,
    coalesce(p_hoje, m.hoje_simulado, (now() at time zone 'America/Porto_Velho')::date)
  );
end;
$$;

-- Usada só pelo script criar-admin (service_role)
create function public.taxa_zero_admin_registrar_admin(p_user_id uuid, p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into taxa_zero.admins (user_id, email) values (p_user_id, lower(p_email))
  on conflict (user_id) do nothing;
$$;

-- Usada só pelo script criar-teste (service_role)
create function public.taxa_zero_admin_marcar_teste(p_provider_id int, p_hoje_simulado date)
returns void
language sql
security definer
set search_path = ''
as $$
  update taxa_zero.motoristas set teste = true, hoje_simulado = p_hoje_simulado where provider_id = p_provider_id;
$$;

revoke all on function public.taxa_zero_sou_admin() from public, anon;
revoke all on function public.taxa_zero_admin_motoristas() from public, anon;
revoke all on function public.taxa_zero_admin_ver(int, date) from public, anon;
revoke all on function public.taxa_zero_admin_registrar_admin(uuid, text) from public, anon, authenticated;
revoke all on function public.taxa_zero_admin_marcar_teste(int, date) from public, anon, authenticated;
grant execute on function public.taxa_zero_sou_admin() to authenticated;
grant execute on function public.taxa_zero_admin_motoristas() to authenticated;
grant execute on function public.taxa_zero_admin_ver(int, date) to authenticated;
grant execute on function public.taxa_zero_admin_registrar_admin(uuid, text) to service_role;
grant execute on function public.taxa_zero_admin_marcar_teste(int, date) to service_role;
