-- Preparação do código de 6 dígitos (MFA) no admin + limpeza de permissões.

-- "Esta conta está na lista de admins?" (sem olhar ao código). Usada pelo site para
-- decidir se mostra o link Admin e se pede o código; não dá acesso a dados.
create or replace function public.is_admin_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_admin_account() from public, anon;
grant execute on function public.is_admin_account() to authenticated;

-- is_admin() só é avaliada em políticas "to authenticated": visitantes sem sessão não precisam dela.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Funções de gatilho não devem ser chamáveis pela API (o Postgres só verifica isto ao criar o gatilho).
revoke all on function public.log_order_event() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.orders_set_paid_at() from public, anon, authenticated;
revoke all on function public.newsletter_status_dates() from public, anon, authenticated;
