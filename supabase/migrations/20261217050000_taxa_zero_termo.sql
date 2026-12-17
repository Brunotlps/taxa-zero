-- Termo de aceite da campanha: o motorista aceita no primeiro acesso, e a data fica gravada.
alter table taxa_zero.motoristas add column aceite_em timestamptz;
comment on column taxa_zero.motoristas.aceite_em is 'Quando o motorista aceitou o termo da campanha no site (null = ainda não aceitou).';

-- montar_campanha passa a devolver aceite_em
create or replace function taxa_zero.montar_campanha(p_provider_id int, p_hoje date)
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
    'aceite_em', m.aceite_em,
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

create function public.taxa_zero_aceitar_termo()
returns timestamptz
language sql
security definer
set search_path = ''
as $$
  update taxa_zero.motoristas
     set aceite_em = coalesce(aceite_em, now())
   where user_id = auth.uid() and not trocar_senha
  returning aceite_em;
$$;
revoke all on function public.taxa_zero_aceitar_termo() from public, anon;
grant execute on function public.taxa_zero_aceitar_termo() to authenticated;

-- O motorista de teste volta ao início também no termo
create or replace function public.taxa_zero_admin_marcar_teste(p_provider_id int, p_hoje_simulado date)
returns void
language sql
security definer
set search_path = ''
as $$
  update taxa_zero.motoristas
     set teste = true, hoje_simulado = p_hoje_simulado, aceite_em = null
   where provider_id = p_provider_id;
$$;
revoke all on function public.taxa_zero_admin_marcar_teste(int, date) from public, anon, authenticated;
grant execute on function public.taxa_zero_admin_marcar_teste(int, date) to service_role;
