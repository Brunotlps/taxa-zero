-- Campanha Taxa Zero: funções usadas só pelo script de cadastro (chave service_role).
-- O schema taxa_zero não é exposto pela API, então o script fala com ele por estas funções.

-- Parceiros com ao menos 1 corrida que conta (fora frota e diária) nos últimos N dias, no horário de Ji-Paraná
create function public.taxa_zero_admin_parceiros_recentes(p_dias int default 21)
returns table (provider_id int, corridas bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select c.provider_id, count(*)
  from staging.d01_corridas c
  where c.resultado = 'concluida'
    and c.frota_dedicada = 0
    and coalesce(c.repasse, 0) > 0
    and c.fim_local >= (now() at time zone 'America/Porto_Velho') - make_interval(days => p_dias)
    and c.provider_id not in (select e.provider_id from taxa_zero.excluidos e)
  group by c.provider_id;
$$;

-- Quem já está cadastrado e com login
create function public.taxa_zero_admin_cadastrados()
returns table (provider_id int, user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select m.provider_id, m.user_id from taxa_zero.motoristas m;
$$;

-- Cadastra (ou atualiza) um motorista e liga ao login
create function public.taxa_zero_admin_registrar(p_provider_id int, p_nome text, p_cpf text, p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into taxa_zero.motoristas (provider_id, nome, cpf, user_id)
  values (p_provider_id, p_nome, p_cpf, p_user_id)
  on conflict (provider_id) do update
    set nome = excluded.nome,
        user_id = coalesce(taxa_zero.motoristas.user_id, excluded.user_id);
$$;

revoke all on function public.taxa_zero_admin_parceiros_recentes(int) from public, anon, authenticated;
revoke all on function public.taxa_zero_admin_cadastrados() from public, anon, authenticated;
revoke all on function public.taxa_zero_admin_registrar(int, text, text, uuid) from public, anon, authenticated;
grant execute on function public.taxa_zero_admin_parceiros_recentes(int) to service_role;
grant execute on function public.taxa_zero_admin_cadastrados() to service_role;
grant execute on function public.taxa_zero_admin_registrar(int, text, text, uuid) to service_role;
