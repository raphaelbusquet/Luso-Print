-- Espelho dos produtos do site (src/data/catalog.ts → /catalog.json), atualizado pela função checkout
-- sempre que há uma publicação nova (ou no botão "Atualizar do site" do admin).
-- Nome, preço, foto e categoria vêm do site; o peso pode ser corrigido no admin (weight_override_g).
create table if not exists public.products (
  id text primary key,
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  img text,
  category text not null default '',
  weight_g integer not null default 400 check (weight_g > 0),       -- peso do código (com caixa)
  weight_override_g integer check (weight_override_g is null or weight_override_g > 0), -- corrigido no admin
  active boolean not null default true,                              -- false = já não está no site
  synced_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Quando foi copiado o catálogo (para a função só sincronizar quando há publicação nova).
create table if not exists public.products_sync (
  id boolean primary key default true check (id),
  catalog_generated_at text,
  synced_at timestamptz not null default now()
);

alter table public.products enable row level security;
alter table public.products_sync enable row level security;

drop policy if exists "products admin leitura" on public.products;
create policy "products admin leitura" on public.products for select to authenticated using (public.is_admin());
drop policy if exists "products admin peso" on public.products;
create policy "products admin peso" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "products_sync admin leitura" on public.products_sync;
create policy "products_sync admin leitura" on public.products_sync for select to authenticated using (public.is_admin());

-- O admin só pode mexer no peso; o resto vem do site.
revoke update on public.products from authenticated;
grant update (weight_override_g, updated_at) on public.products to authenticated;

notify pgrst, 'reload schema';
