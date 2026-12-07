-- Filamentos (app /filamentos no iPhone): cada bobina que chega é registada com foto e etiqueta QR (código F0001…);
-- ao usar, desconta-se em gramas. O "em stock" da aba Materiais (material_colors) passa a seguir estas bobinas:
-- um par material × cor com bobinas registadas fica disponível enquanto o total restante for ≥ ao mínimo.
-- Pares sem nenhuma bobina registada continuam manuais (botões da aba Materiais).

create sequence if not exists public.filament_code_seq;

create table if not exists public.filament_spools (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('F' || lpad(nextval('public.filament_code_seq')::text, 4, '0')),
  material text not null references public.materials(name) on update cascade,
  color text not null references public.colors(name) on update cascade,
  color_label text check (color_label is null or length(color_label) <= 60), -- nome do fabricante (ex.: "Jade White")
  brand text not null default 'Bambu Lab' check (length(brand) between 1 and 40),
  initial_g integer not null default 1000 check (initial_g between 1 and 20000),
  remaining_g integer not null check (remaining_g >= 0),
  photo_url text,
  notes text check (notes is null or length(notes) <= 300),
  received_at timestamptz not null default now(),
  finished_at timestamptz,
  created_by text,
  updated_at timestamptz not null default now()
);
create index if not exists filament_spools_pair on public.filament_spools (material, color) where finished_at is null;

create table if not exists public.filament_movements (
  id bigint generated always as identity primary key,
  spool_id uuid not null references public.filament_spools(id) on delete cascade,
  kind text not null check (kind in ('in', 'use', 'adjust', 'finish')),
  grams integer not null,              -- variação (negativa ao usar)
  remaining_after integer not null,
  note text check (note is null or length(note) <= 200),
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists filament_movements_spool on public.filament_movements (spool_id, created_at desc);

-- Mínimo para um par material × cor contar como "em stock" no site.
create table if not exists public.filament_settings (
  id boolean primary key default true check (id),
  min_available_g integer not null default 100 check (min_available_g >= 0)
);
insert into public.filament_settings (id) values (true) on conflict do nothing;

alter table public.filament_spools enable row level security;
alter table public.filament_movements enable row level security;
alter table public.filament_settings enable row level security;

drop policy if exists filament_spools_admin on public.filament_spools;
create policy filament_spools_admin on public.filament_spools for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists filament_movements_admin on public.filament_movements;
create policy filament_movements_admin on public.filament_movements for select to authenticated using (public.is_admin());
drop policy if exists filament_settings_admin on public.filament_settings;
create policy filament_settings_admin on public.filament_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.filament_spools, public.filament_movements, public.filament_settings from anon;
grant select, insert, update, delete on public.filament_spools to authenticated;
grant select on public.filament_movements to authenticated;
grant select, update on public.filament_settings to authenticated;
grant usage on sequence public.filament_code_seq to authenticated;

-- Recalcula o "em stock" de um par a partir das bobinas (só muda a linha se o valor mudar,
-- para o aviso "voltou ao stock" — webhook swift-action — só disparar quando de facto volta).
create or replace function public.filament_sync_availability(p_material text, p_color text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_total integer;
  v_min integer;
  v_tracked boolean;
begin
  select exists(select 1 from filament_spools where material = p_material and color = p_color) into v_tracked;
  if not v_tracked then return; end if;
  select coalesce(sum(remaining_g), 0) into v_total from filament_spools
    where material = p_material and color = p_color and finished_at is null;
  select min_available_g into v_min from filament_settings where id;
  insert into material_colors (material, color, available) values (p_material, p_color, v_total >= coalesce(v_min, 100))
  on conflict (material, color) do update set available = excluded.available
    where material_colors.available is distinct from excluded.available;
end $$;
revoke execute on function public.filament_sync_availability(text, text) from public, anon, authenticated;

create or replace function public.filament_spools_after_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform filament_sync_availability(old.material, old.color); end if;
  if tg_op in ('INSERT', 'UPDATE') then perform filament_sync_availability(new.material, new.color); end if;
  return null;
end $$;
drop trigger if exists filament_spools_after_change on public.filament_spools;
create trigger filament_spools_after_change after insert or update or delete on public.filament_spools
  for each row execute function public.filament_spools_after_change();

-- Registo de chegada: cria N bobinas iguais (uma etiqueta para cada) e o movimento de entrada.
create or replace function public.filament_receive(
  p_material text, p_color text, p_grams integer, p_count integer,
  p_brand text default 'Bambu Lab', p_color_label text default null, p_photo_url text default null, p_notes text default null
) returns setof public.filament_spools
language plpgsql security definer set search_path = public as $$  -- movimentos só se escrevem por aqui
declare
  v_spool filament_spools;
  v_who text := auth.jwt() ->> 'email';
begin
  if not public.is_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  if p_count < 1 or p_count > 20 then raise exception 'quantidade inválida'; end if;
  for i in 1..p_count loop
    insert into filament_spools (material, color, color_label, brand, initial_g, remaining_g, photo_url, notes, created_by)
    values (p_material, p_color, nullif(btrim(p_color_label), ''), coalesce(nullif(btrim(p_brand), ''), 'Bambu Lab'),
            p_grams, p_grams, p_photo_url, nullif(btrim(p_notes), ''), v_who)
    returning * into v_spool;
    insert into filament_movements (spool_id, kind, grams, remaining_after, created_by)
    values (v_spool.id, 'in', p_grams, p_grams, v_who);
    return next v_spool;
  end loop;
end $$;

-- Usar (grams > 0 desconta), corrigir para um valor (p_set_remaining) ou dar como acabada (p_finish).
create or replace function public.filament_move(
  p_spool uuid, p_grams integer default null, p_set_remaining integer default null,
  p_finish boolean default false, p_note text default null
) returns public.filament_spools
language plpgsql security definer set search_path = public as $$  -- movimentos só se escrevem por aqui
declare
  v_spool filament_spools;
  v_new integer;
  v_old integer;
  v_kind text;
  v_who text := auth.jwt() ->> 'email';
begin
  if not public.is_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  select * into v_spool from filament_spools where id = p_spool for update;
  if not found then raise exception 'bobina não encontrada'; end if;
  v_old := v_spool.remaining_g;
  if p_finish then
    v_new := 0; v_kind := 'finish';
  elsif p_set_remaining is not null then
    if p_set_remaining < 0 or p_set_remaining > 20000 then raise exception 'valor inválido'; end if;
    v_new := p_set_remaining; v_kind := 'adjust';
  else
    if p_grams is null or p_grams <= 0 or p_grams > 20000 then raise exception 'gramas inválidas'; end if;
    v_new := greatest(v_spool.remaining_g - p_grams, 0); v_kind := 'use';
  end if;
  update filament_spools set
    remaining_g = v_new,
    finished_at = case when p_finish or v_new = 0 then coalesce(finished_at, now())
                       when v_new > 0 then null else finished_at end,
    updated_at = now()
  where id = p_spool returning * into v_spool;
  insert into filament_movements (spool_id, kind, grams, remaining_after, note, created_by)
  values (p_spool, v_kind, v_new - v_old, v_new,
          nullif(btrim(p_note), ''), v_who);
  return v_spool;
end $$;
revoke execute on function public.filament_receive(text, text, integer, integer, text, text, text, text) from public, anon;
revoke execute on function public.filament_move(uuid, integer, integer, boolean, text) from public, anon;
grant execute on function public.filament_receive(text, text, integer, integer, text, text, text, text) to authenticated;
grant execute on function public.filament_move(uuid, integer, integer, boolean, text) to authenticated;

-- Resumo por par (aba Materiais mostra os gramas; a app mostra o stock).
create or replace view public.filament_stock with (security_invoker = true) as
  select material, color,
         sum(remaining_g) filter (where finished_at is null)::integer as remaining_g,
         count(*) filter (where finished_at is null)::integer as spools
  from public.filament_spools group by material, color;
grant select on public.filament_stock to authenticated;

-- Fotos das bobinas: pasta pública, só admins enviam/apagam; até 5 MB, só imagens.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('filament-photos', 'filament-photos', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists filament_photos_admin_insert on storage.objects;
drop policy if exists filament_photos_admin_select on storage.objects;
drop policy if exists filament_photos_admin_delete on storage.objects;
create policy filament_photos_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'filament-photos' and public.is_admin());
create policy filament_photos_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'filament-photos' and public.is_admin());
create policy filament_photos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'filament-photos' and public.is_admin());

notify pgrst, 'reload schema';
