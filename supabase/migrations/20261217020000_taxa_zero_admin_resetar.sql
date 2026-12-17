-- Campanha Taxa Zero: o suporte volta a senha do motorista para o CPF e obriga a troca no próximo acesso.
-- Só a chave service_role (script) chama. Devolve o login e o CPF para o script redefinir a senha no Auth.
create function public.taxa_zero_admin_resetar(p_provider_id int)
returns table (user_id uuid, cpf text)
language sql
security definer
set search_path = ''
as $$
  update taxa_zero.motoristas m
     set trocar_senha = true
   where m.provider_id = p_provider_id and m.user_id is not null
  returning m.user_id, m.cpf;
$$;

revoke all on function public.taxa_zero_admin_resetar(int) from public, anon, authenticated;
grant execute on function public.taxa_zero_admin_resetar(int) to service_role;
