-- Admin da Taxa Zero troca a senha gerada pelo criar-admin no primeiro acesso ao /admin.
-- Só mexe em taxa_zero.admins: nada do motorista, nada do public.usuarios do painel.
-- Aplicada no Dash-Showfair (produção).

alter table taxa_zero.admins add column trocar_senha boolean not null default false;
comment on column taxa_zero.admins.trocar_senha is 'true quando a senha atual foi gerada pelo criar-admin: o /admin pede uma senha nova antes de abrir.';

-- Os dois admins de hoje entraram com senha gerada pelo script
update taxa_zero.admins set trocar_senha = true;

-- criar-admin: p_trocar_senha = true quando o script acabou de gerar a senha
drop function public.taxa_zero_admin_registrar_admin(uuid, text);
create function public.taxa_zero_admin_registrar_admin(p_user_id uuid, p_email text, p_trocar_senha boolean default false)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into taxa_zero.admins (user_id, email, trocar_senha) values (p_user_id, lower(p_email), p_trocar_senha)
  on conflict (user_id) do update set trocar_senha = taxa_zero.admins.trocar_senha or excluded.trocar_senha;
$$;
revoke all on function public.taxa_zero_admin_registrar_admin(uuid, text, boolean) from public, anon, authenticated;

-- /admin: o admin logado precisa trocar a senha?
create function public.taxa_zero_admin_trocar_senha_pendente()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select a.trocar_senha from taxa_zero.admins a where a.user_id = auth.uid()), false);
$$;

-- /admin: marca que o admin logado trocou a senha
create function public.taxa_zero_admin_senha_trocada()
returns void
language sql
security definer
set search_path = ''
as $$
  update taxa_zero.admins set trocar_senha = false where user_id = auth.uid();
$$;

revoke all on function public.taxa_zero_admin_trocar_senha_pendente() from public, anon;
revoke all on function public.taxa_zero_admin_senha_trocada() from public, anon;
grant execute on function public.taxa_zero_admin_trocar_senha_pendente() to authenticated;
grant execute on function public.taxa_zero_admin_senha_trocada() to authenticated;
