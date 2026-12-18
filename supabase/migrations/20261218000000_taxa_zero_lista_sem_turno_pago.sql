-- Campanha Taxa Zero: a lista de corridas (motorista e admin) mostra só as que contam.
-- Corridas de turno pago (carro da frota ou diária) deixam de aparecer; a apuração não muda.
create or replace function taxa_zero.montar_corridas(p_provider_id int, p_semana date)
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
    and c.semana_inicio = date_trunc('week', p_semana)::date
    and c.motivo_exclusao is null;
$$;
revoke all on function taxa_zero.montar_corridas(int, date) from public, anon, authenticated;
