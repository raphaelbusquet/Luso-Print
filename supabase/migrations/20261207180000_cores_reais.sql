-- Cores reais: as 12 cores genéricas (branco, verde…) saem; as cores passam a ser as exatas das bobinas
-- (ex.: "jade white" do PLA Basic), criadas sozinhas quando a app Filamentos regista ou muda a cor de uma
-- bobina. Cada produto escolhe no admin com que cores trabalha (products.color_options).

-- 1. Começar do zero: bobina de teste (F0001) e o histórico, pares material × cor e cores genéricas.
--    A sequência das etiquetas não volta atrás: a próxima continua a ser F0002.
delete from public.filament_movements;
delete from public.filament_spools;
delete from public.material_colors;
delete from public.colors;
select setval('public.filament_code_seq', 1, true); -- próxima etiqueta: F0002

-- 2. Nomes mais compridos (nomes da Bambu) e cor com várias tonalidades (Silk Dual, Gradient…).
alter table public.colors drop constraint if exists colors_name_check;
alter table public.colors add constraint colors_name_check check (name = lower(btrim(name)) and length(name) between 1 and 60);
alter table public.colors drop constraint if exists colors_hex_check;
alter table public.colors add constraint colors_hex_check check (hex ~ '^#[0-9A-Fa-f]{6}(,#[0-9A-Fa-f]{6}){0,7}$');

-- 3. A cor da bobina é o nome que está no rótulo (em minúsculas); se ainda não existir na lista de cores,
--    entra com a cor exata da bobina. Serve para "Chegou filamento" e para "Mudar cor".
create or replace function public.filament_spools_ensure_color()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.color := lower(btrim(regexp_replace(new.color, '\s+', ' ', 'g')));
  if new.color = '' then raise exception 'falta o nome da cor'; end if;
  insert into colors (name, hex, sort)
  values (new.color, coalesce(nullif(btrim(new.color_hex), ''), '#CCCCCC'), coalesce((select max(sort) from colors), 0) + 10)
  on conflict (name) do nothing;
  return new;
end $$;
revoke execute on function public.filament_spools_ensure_color() from public, anon, authenticated;
drop trigger if exists filament_spools_ensure_color on public.filament_spools;
create trigger filament_spools_ensure_color before insert or update of color, color_hex on public.filament_spools
  for each row execute function public.filament_spools_ensure_color();

-- 4. Cores de cada produto, escolhidas no admin: [{ "color": "jade white", "materials": ["PLA Basic"] }, …].
--    null = usa a lista que está no código.
alter table public.products add column if not exists color_options jsonb
  check (color_options is null or jsonb_typeof(color_options) = 'array');
grant update (color_options) on public.products to authenticated;
grant insert (color_options) on public.products to authenticated;
