-- Produtos editáveis no admin (aba Produtos):
--  • produtos do site (source = 'site'): o admin pode pôr por cima preço, descrição e fotos
--    (price_override, description_override, images_override); o resto continua a vir do código.
--  • produtos novos criados no admin (source = 'admin'): vivem só no banco, numa secção (universo) da loja.
-- A loja lê esta tabela (só linhas ativas) e o checkout confere os preços por ela.

alter table public.products
  add column if not exists source text not null default 'site',
  add column if not exists universo_id text,                       -- secção da loja (bebes, cozinha, …); null = não é da loja
  add column if not exists description text,                       -- descrição do código / do produto novo
  add column if not exists images text[] not null default '{}',     -- fotos do código / do produto novo (1.ª = capa)
  add column if not exists tag text,                               -- NOVO, PERSONALIZÁVEL, EDIÇÃO LIMITADA
  add column if not exists edit_price boolean not null default false, -- o preço do site pode ser mudado no admin
  add column if not exists price_override numeric(10,2),
  add column if not exists description_override text,
  add column if not exists images_override text[],
  add column if not exists created_at timestamptz not null default now();

alter table public.products drop constraint if exists products_source_check;
alter table public.products add constraint products_source_check check (source in ('site', 'admin'));
alter table public.products drop constraint if exists products_price_override_check;
alter table public.products add constraint products_price_override_check check (price_override is null or price_override >= 0);
alter table public.products drop constraint if exists products_admin_fields_check;
alter table public.products add constraint products_admin_fields_check
  check (source = 'site' or (universo_id is not null and length(trim(name)) > 0));

-- Num produto do site, o que vem do código não se muda à mão (a próxima publicação repunha-o).
-- Só vale para quem entra pela API com sessão (admin no site); a função checkout (service_role) sincroniza.
create or replace function public.products_guard_site_fields()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  new.source := old.source;
  if old.source = 'site' then
    new.name := old.name; new.price := old.price; new.img := old.img; new.category := old.category;
    new.weight_g := old.weight_g; new.active := old.active; new.universo_id := old.universo_id;
    new.description := old.description; new.images := old.images; new.tag := old.tag; new.edit_price := old.edit_price;
    if not old.edit_price then new.price_override := null; end if;
  else
    new.price_override := null; new.description_override := null; new.images_override := null;
    new.img := new.images[1];
  end if;
  return new;
end $$;
drop trigger if exists products_guard_site_fields on public.products;
create trigger products_guard_site_fields before update on public.products
  for each row execute function public.products_guard_site_fields();

-- Leitura pública (a loja precisa dos preços/fotos corrigidos e dos produtos novos).
grant select on public.products to anon, authenticated;
drop policy if exists "products leitura publica" on public.products;
create policy "products leitura publica" on public.products for select to anon, authenticated using (active);

-- Admin: editar e criar. A política de update já existe ("products admin peso").
revoke update on public.products from authenticated;
grant update (weight_override_g, price_override, description_override, images_override,
              name, price, img, category, universo_id, description, images, tag, weight_g, active, updated_at)
  on public.products to authenticated;
revoke insert on public.products from authenticated;
grant insert (id, source, name, price, img, category, universo_id, description, images, tag, weight_g, active)
  on public.products to authenticated;
drop policy if exists "products admin novo" on public.products;
create policy "products admin novo" on public.products for insert to authenticated
  with check (public.is_admin() and source = 'admin');
drop policy if exists "products admin apagar novo" on public.products;
create policy "products admin apagar novo" on public.products for delete to authenticated
  using (public.is_admin() and source = 'admin');
grant delete on public.products to authenticated;

-- Fotos dos produtos: pasta pública, só admins enviam/apagam; até 5 MB, só imagens.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_images_admin_insert on storage.objects;
drop policy if exists product_images_admin_update on storage.objects;
drop policy if exists product_images_admin_delete on storage.objects;
drop policy if exists product_images_admin_select on storage.objects;
create policy product_images_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

notify pgrst, 'reload schema';
