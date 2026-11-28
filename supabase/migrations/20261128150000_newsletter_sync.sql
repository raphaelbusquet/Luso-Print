-- Fase 3: lista de e-mails sincronizada com o Resend.

-- Limite de tentativas do código de verificação da newsletter.
alter table public.newsletter_verifications
  add column if not exists attempts int not null default 0,
  add column if not exists sent_at timestamptz not null default now();

-- Admin pode descadastrar (o resto da escrita é feito pelas edge functions).
drop policy if exists admin_update on public.newsletter;
create policy admin_update on public.newsletter
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- unsubscribed_at acompanha o estado.
create or replace function public.newsletter_status_dates()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'unsubscribed' and (tg_op = 'INSERT' or old.status <> 'unsubscribed') then
    new.unsubscribed_at := coalesce(new.unsubscribed_at, now());
  elsif new.status = 'subscribed' then
    new.unsubscribed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists newsletter_status_dates on public.newsletter;
create trigger newsletter_status_dates before insert or update on public.newsletter
  for each row execute function public.newsletter_status_dates();

-- Database Webhook → edge function sync-resend-contact.
-- O cabeçalho (com a service key) é copiado do webhook já existente em `orders`,
-- para a chave nunca ficar escrita neste repositório público.
do $$
declare
  raw text;
  headers text;
  base text;
begin
  select encode(t.tgargs, 'escape') into raw
  from pg_trigger t
  where t.tgrelid = 'public.orders'::regclass and t.tgname = 'order-status-changed'
  limit 1;
  if raw is null then
    raise exception 'webhook order-status-changed não encontrado; criar o webhook da newsletter no painel';
  end if;
  base := regexp_replace(split_part(raw, '\000', 1), '/functions/v1/.*$', '');
  headers := split_part(raw, '\000', 3);

  execute 'drop trigger if exists "newsletter-sync" on public.newsletter';
  execute format(
    'create trigger "newsletter-sync" after insert or update on public.newsletter
       for each row execute function supabase_functions.http_request(%L, %L, %L, %L, %L)',
    base || '/functions/v1/sync-resend-contact', 'POST', headers, '{}', '5000'
  );
end;
$$;

-- E-mails da lista sempre em minúsculas (o webhook do Resend compara assim).
update public.newsletter n set email = lower(btrim(n.email))
where n.email <> lower(btrim(n.email))
  and not exists (select 1 from public.newsletter m where m.email = lower(btrim(n.email)));
