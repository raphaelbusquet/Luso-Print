-- Listas de materiais e cores editáveis no admin (antes fixas no código).
create table if not exists public.materials (
  name text primary key check (length(btrim(name)) between 1 and 40),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.colors (
  name text primary key check (name = lower(btrim(name)) and length(name) between 1 and 30),
  hex text not null check (hex ~ '^#[0-9A-Fa-f]{6}$'),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.materials enable row level security;
alter table public.colors enable row level security;

drop policy if exists public_read on public.materials;
create policy public_read on public.materials for select using (true);
drop policy if exists admin_write on public.materials;
create policy admin_write on public.materials for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists public_read on public.colors;
create policy public_read on public.colors for select using (true);
drop policy if exists admin_write on public.colors;
create policy admin_write on public.colors for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Valores que estavam em src/data/materials.ts e VISUAL_COLORS (src/data/shop.ts).
insert into public.materials (name, sort) values
  ('PLA Basic', 10), ('PLA Mate', 20), ('PLA Silk', 30), ('PLA Translucent', 40),
  ('PETG HF', 50), ('PETG Basic', 60), ('PETG Translucent', 70)
on conflict do nothing;

insert into public.colors (name, hex, sort) values
  ('branco', '#F5F1EC', 10), ('cinza', '#C8C8C8', 20), ('preto', '#4A4A4A', 30),
  ('bege', '#DDD0B8', 40), ('marrom', '#C4967A', 50), ('vermelho', '#ECA8A8', 60),
  ('laranja', '#F5C8A0', 70), ('amarelo', '#F5E4A0', 80), ('verde', '#AECDA8', 90),
  ('azul', '#A8C0D8', 100), ('rosa', '#F2B8C6', 110), ('lilás', '#C8B0D8', 120)
on conflict do nothing;
