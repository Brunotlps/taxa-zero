-- Campanha Taxa Zero: o operador do /admin volta a senha do motorista para o CPF, sem depender do script.
-- A senha nova é o CPF (bcrypt, como o Supabase Auth grava), o motorista é desconectado de todos os aparelhos
-- e precisa criar uma senha nova no próximo acesso. O CPF nunca volta para o navegador.
create table taxa_zero.senhas_resetadas (
  id bigint generated always as identity primary key,
  provider_id int not null references taxa_zero.motoristas(provider_id) on delete cascade,
  admin_user_id uuid not null,
  admin_email text,
  em timestamptz not null default now()
);
comment on table taxa_zero.senhas_resetadas is 'Quem voltou a senha de qual motorista para o CPF pelo /admin, e quando.';
alter table taxa_zero.senhas_resetadas enable row level security;
create policy admin_le on taxa_zero.senhas_resetadas for select to authenticated using ((select taxa_zero.eh_admin()));
grant select on taxa_zero.senhas_resetadas to authenticated;

create function public.taxa_zero_admin_resetar_senha(p_provider_id int)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m taxa_zero.motoristas;
begin
  if not taxa_zero.eh_admin() then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  select * into m from taxa_zero.motoristas where provider_id = p_provider_id and user_id is not null;
  if not found then
    raise exception 'sem_login' using errcode = 'P0002';
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(m.cpf, extensions.gen_salt('bf', 10)),
         updated_at = now()
   where id = m.user_id;
  delete from auth.refresh_tokens where user_id = m.user_id::text;
  delete from auth.sessions where user_id = m.user_id;

  update taxa_zero.motoristas set trocar_senha = true where provider_id = p_provider_id;
  insert into taxa_zero.senhas_resetadas (provider_id, admin_user_id, admin_email)
  values (p_provider_id, auth.uid(), (select a.email from taxa_zero.admins a where a.user_id = auth.uid()));
end;
$$;

revoke all on function public.taxa_zero_admin_resetar_senha(int) from public, anon;
grant execute on function public.taxa_zero_admin_resetar_senha(int) to authenticated;
