-- Auditoria de 02/12/2026: limites contra abuso (sem mudar o uso normal).

-- 1) Imagens geradas pela OpenAI (generate-sign-image): registo para limitar por pessoa e por dia.
create table if not exists public.image_generations (
  id bigserial primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists image_generations_user_day on public.image_generations (user_id, created_at desc);
alter table public.image_generations enable row level security; -- sem políticas: só as funções (service role)

-- 2) Limite de pedidos por ligação (encomendas, "já paguei", códigos da newsletter).
--    A chave leva o IP já cifrado (SHA-256) — o IP em claro nunca é guardado.
create table if not exists public.rate_limit_events (
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_events_key_time on public.rate_limit_events (key, created_at desc);
alter table public.rate_limit_events enable row level security; -- sem políticas: só as funções

-- Regista uma tentativa e diz se ainda está dentro do limite (true = pode continuar).
create or replace function public.rate_limit_hit(p_key text, p_limit int, p_window interval)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.rate_limit_events where created_at < now() - interval '1 day' and random() < 0.05; -- limpeza aos poucos
  select count(*) into n from public.rate_limit_events where key = p_key and created_at > now() - p_window;
  if n >= p_limit then return false; end if;
  insert into public.rate_limit_events (key) values (p_key);
  return true;
end;
$$;
revoke all on function public.rate_limit_hit(text, int, interval) from public, anon, authenticated;

-- 3) Pasta pública das imagens dos letreiros: só imagens até 5 MB.
update storage.buckets
set file_size_limit = 5242880, allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id = 'generated-images';

notify pgrst, 'reload schema';
