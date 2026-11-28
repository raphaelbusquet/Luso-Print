-- Fase 0: admins no banco + RLS fechado.
-- Antes: admin = e-mail fixo no código; coupons legível/alterável por qualquer um;
-- qualquer visitante podia apagar/substituir imagens de outros no bucket.

-- ── Admins ────────────────────────────────────────────────────────────────
create table if not exists public.admins (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

insert into public.admins (email) values ('raphaelbusquet@outlook.com')
on conflict do nothing;

create or replace function public.is_admin()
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

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- admins: só admins veem a lista; ninguém altera pela API (só SQL/painel)
drop policy if exists admins_read on public.admins;
create policy admins_read on public.admins
  for select to authenticated using (public.is_admin());

-- ── orders ────────────────────────────────────────────────────────────────
drop policy if exists admin_all on public.orders;
create policy admin_all on public.orders
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ── material_colors ───────────────────────────────────────────────────────
drop policy if exists admin_write on public.material_colors;
create policy admin_write on public.material_colors
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- public_read (select para todos) continua.

-- ── stock_notifications ───────────────────────────────────────────────────
drop policy if exists admin_read on public.stock_notifications;
create policy admin_read on public.stock_notifications
  for select to authenticated using (public.is_admin());
drop policy if exists anyone_insert on public.stock_notifications;
create policy anyone_insert on public.stock_notifications
  for insert to anon, authenticated
  with check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254);

-- ── coupons: sai do navegador (validação/resgate via edge function `coupon`) ─
drop policy if exists allow_insert on public.coupons;
drop policy if exists allow_select on public.coupons;
drop policy if exists allow_update on public.coupons;
drop policy if exists admin_all on public.coupons;
create policy admin_all on public.coupons
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ── newsletter / verificações: só a edge function (service role) escreve ──
drop policy if exists allow_insert on public.newsletter;
drop policy if exists admin_read on public.newsletter;
create policy admin_read on public.newsletter
  for select to authenticated using (public.is_admin());

drop policy if exists allow_insert on public.newsletter_verifications;
drop policy if exists allow_update on public.newsletter_verifications;

-- ── Storage generated-images: cada utilizador só mexe na sua pasta ────────
-- (bucket é público: o URL da imagem continua a abrir sem policy de select)
drop policy if exists "policy 1yhuiye_0" on storage.objects;
drop policy if exists "policy 1yhuiye_1" on storage.objects;
drop policy if exists "policy 1yhuiye_2" on storage.objects;
drop policy if exists "policy 1yhuiye_3" on storage.objects;
drop policy if exists generated_images_own_insert on storage.objects;
drop policy if exists generated_images_own_update on storage.objects;
drop policy if exists generated_images_own_delete on storage.objects;
drop policy if exists generated_images_own_select on storage.objects;

create policy generated_images_own_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'generated-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy generated_images_own_update on storage.objects
  for update to authenticated
  using (bucket_id = 'generated-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy generated_images_own_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'generated-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy generated_images_own_select on storage.objects
  for select to authenticated
  using (bucket_id = 'generated-images' and (storage.foldername(name))[1] = auth.uid()::text);
