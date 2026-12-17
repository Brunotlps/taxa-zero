-- Campanha Taxa Zero: histórico de corridas por semana (motorista e admin).

-- A view ganha a forma de pagamento e o valor da corrida (colunas novas no fim)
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
  end as taxa,
  case c.payment_mode when 1 then 'Dinheiro' when 9 then 'Pix' when 7 then 'Saldo' else 'Outro' end as forma,
  -- valor da corrida antes do cupom: em dinheiro/Pix, o que foi cobrado + o cupom (já com ajuste de fim); nos demais, o GMV cheio
  case when c.payment_mode in (1, 9) and not (c.cupom is not null and c.cupom <> '' and coalesce(c.desconto_cupom, 0) = 0)
       then c.cobrado_passageiro + coalesce(c.desconto_cupom, 0)
       else c.gmv_cheio end as valor
from base c
cross join taxa_zero.parametros p
where c.resultado = 'concluida'
  and c.fim_local >= p.inicio
  and c.fim_local < p.fim + 1
  and c.provider_id not in (select provider_id from taxa_zero.excluidos);

-- Corridas de um motorista numa semana, da mais recente para a mais antiga
create function taxa_zero.montar_corridas(p_provider_id int, p_semana date)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(json_agg(json_build_object(
           'request_id', c.request_id,
           'quando', c.fim_local,
           'forma', c.forma,
           'valor', round(c.valor, 2),
           'taxa', c.taxa,
           'conta', c.motivo_exclusao is null,
           'motivo', c.motivo_exclusao
         ) order by c.fim_local desc), '[]'::json)
  from taxa_zero.corridas c
  where c.provider_id = p_provider_id
    and c.semana_inicio = date_trunc('week', p_semana)::date;
$$;
revoke all on function taxa_zero.montar_corridas(int, date) from public, anon, authenticated;

-- Motorista: as próprias corridas da semana (até o "hoje" dele)
create function public.taxa_zero_minhas_corridas(p_semana date)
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
    raise exception 'trocar_senha' using errcode = '42501';
  end if;
  if p_semana > coalesce(m.hoje_simulado, (now() at time zone 'America/Porto_Velho')::date) then
    return '[]'::json;
  end if;
  return taxa_zero.montar_corridas(m.provider_id, p_semana);
end;
$$;

-- Admin: corridas de qualquer motorista cadastrado
create function public.taxa_zero_admin_corridas(p_provider_id int, p_semana date)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not taxa_zero.eh_admin() then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  return taxa_zero.montar_corridas(p_provider_id, p_semana);
end;
$$;

revoke all on function public.taxa_zero_minhas_corridas(date) from public, anon;
revoke all on function public.taxa_zero_admin_corridas(int, date) from public, anon;
grant execute on function public.taxa_zero_minhas_corridas(date) to authenticated;
grant execute on function public.taxa_zero_admin_corridas(int, date) to authenticated;
