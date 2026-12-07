-- Cor exata de cada bobina (paleta Bambu, tirada da foto ou seletor), além da família do site em `color`.
-- Multicor: vários hex separados por vírgula.
alter table public.filament_spools add column if not exists color_hex text;
alter table public.filament_spools drop constraint if exists filament_spools_color_hex_check;
alter table public.filament_spools add constraint filament_spools_color_hex_check
  check (color_hex is null or color_hex ~ '^#[0-9A-Fa-f]{6}(,#[0-9A-Fa-f]{6}){0,7}$');

-- filament_receive passa a receber a cor exata (a versão antiga sai, para a API não ficar com duas).
drop function if exists public.filament_receive(text, text, integer, integer, text, text, text, text);
create or replace function public.filament_receive(
  p_material text, p_color text, p_grams integer, p_count integer,
  p_brand text default 'Bambu Lab', p_color_label text default null, p_photo_url text default null, p_notes text default null,
  p_color_hex text default null
) returns setof public.filament_spools
language plpgsql security definer set search_path = public as $$  -- movimentos só se escrevem por aqui
declare
  v_spool filament_spools;
  v_who text := auth.jwt() ->> 'email';
begin
  if not public.is_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  if p_count < 1 or p_count > 20 then raise exception 'quantidade inválida'; end if;
  for i in 1..p_count loop
    insert into filament_spools (material, color, color_label, color_hex, brand, initial_g, remaining_g, photo_url, notes, created_by)
    values (p_material, p_color, nullif(btrim(p_color_label), ''), nullif(btrim(p_color_hex), ''),
            coalesce(nullif(btrim(p_brand), ''), 'Bambu Lab'), p_grams, p_grams, p_photo_url, nullif(btrim(p_notes), ''), v_who)
    returning * into v_spool;
    insert into filament_movements (spool_id, kind, grams, remaining_after, created_by)
    values (v_spool.id, 'in', p_grams, p_grams, v_who);
    return next v_spool;
  end loop;
end $$;
revoke execute on function public.filament_receive(text, text, integer, integer, text, text, text, text, text) from public, anon;
grant execute on function public.filament_receive(text, text, integer, integer, text, text, text, text, text) to authenticated;

-- Bobina reabastecida pode passar de 20 kg no total recebido.
alter table public.filament_spools drop constraint if exists filament_spools_initial_g_check;
alter table public.filament_spools add constraint filament_spools_initial_g_check check (initial_g between 1 and 50000);

-- filament_move ganha p_add ("Chegou mais": soma gramas à bobina, conta como entrada no histórico).
drop function if exists public.filament_move(uuid, integer, integer, boolean, text);
create or replace function public.filament_move(
  p_spool uuid, p_grams integer default null, p_set_remaining integer default null,
  p_finish boolean default false, p_note text default null, p_add integer default null
) returns public.filament_spools
language plpgsql security definer set search_path = public as $$  -- movimentos só se escrevem por aqui
declare
  v_spool filament_spools;
  v_new integer;
  v_old integer;
  v_kind text;
  v_initial integer;
  v_who text := auth.jwt() ->> 'email';
begin
  if not public.is_admin() then raise exception 'sem permissão' using errcode = '42501'; end if;
  select * into v_spool from filament_spools where id = p_spool for update;
  if not found then raise exception 'bobina não encontrada'; end if;
  v_old := v_spool.remaining_g;
  v_initial := v_spool.initial_g;
  if p_finish then
    v_new := 0; v_kind := 'finish';
  elsif p_add is not null then
    if p_add <= 0 or p_add > 20000 then raise exception 'gramas inválidas'; end if;
    v_new := least(v_old + p_add, 50000); v_kind := 'in';
    v_initial := least(v_initial + p_add, 50000); -- a barra passa a contar sobre o total recebido
  elsif p_set_remaining is not null then
    if p_set_remaining < 0 or p_set_remaining > 50000 then raise exception 'valor inválido'; end if;
    v_new := p_set_remaining; v_kind := 'adjust';
  else
    if p_grams is null or p_grams <= 0 or p_grams > 20000 then raise exception 'gramas inválidas'; end if;
    v_new := greatest(v_old - p_grams, 0); v_kind := 'use';
  end if;
  update filament_spools set
    remaining_g = v_new,
    initial_g = greatest(v_initial, v_new),
    finished_at = case when p_finish or v_new = 0 then coalesce(finished_at, now()) else null end,
    updated_at = now()
  where id = p_spool returning * into v_spool;
  insert into filament_movements (spool_id, kind, grams, remaining_after, note, created_by)
  values (p_spool, v_kind, v_new - v_old, v_new, nullif(btrim(p_note), ''), v_who);
  return v_spool;
end $$;
revoke execute on function public.filament_move(uuid, integer, integer, boolean, text, integer) from public, anon;
grant execute on function public.filament_move(uuid, integer, integer, boolean, text, integer) to authenticated;

-- O próximo código continua a seguir o maior que existe (ensaios em transação gastam números do contador).
select setval('public.filament_code_seq',
  greatest(coalesce((select max(substring(code from 2)::int) from public.filament_spools), 0), 1),
  exists(select 1 from public.filament_spools));

notify pgrst, 'reload schema';
