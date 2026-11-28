-- Fase 1: CRM — clientes, pedidos ligados a clientes, pagamento e histórico.

-- ── Clientes ──────────────────────────────────────────────────────────────
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique check (email = lower(btrim(email)) and email like '%@%'),
  phone text,
  nif text check (nif is null or nif ~ '^[0-9]{9}$'),
  address_line text,
  postal_code text,
  city text,
  country text not null default 'Portugal',
  user_id uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.customers enable row level security;

drop policy if exists admin_all on public.customers;
create policy admin_all on public.customers
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists customers_touch on public.customers;
create trigger customers_touch before update on public.customers
  for each row execute function public.touch_updated_at();

-- ── Pedidos: novas colunas ────────────────────────────────────────────────
alter table public.orders
  add column if not exists customer_id uuid references public.customers(id) on delete set null,
  add column if not exists shipping_address jsonb,
  add column if not exists nif text,
  add column if not exists subtotal numeric,
  add column if not exists discount numeric not null default 0,
  add column if not exists shipping numeric not null default 0,
  add column if not exists coupon_code text,
  add column if not exists payment_method text not null default 'manual'
    check (payment_method in ('stripe', 'mbway', 'transfer', 'whatsapp', 'cash', 'manual')),
  add column if not exists payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'refunded', 'cancelled')),
  add column if not exists paid_at timestamptz,
  add column if not exists stripe_session_id text unique,
  add column if not exists source text not null default 'manual'
    check (source in ('site', 'manual')),
  add column if not exists public_token uuid not null default gen_random_uuid() unique,
  add column if not exists price_check text;

create index if not exists orders_customer_id_idx on public.orders (customer_id);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

-- Número do pedido gerado no banco: LP-AAAAMMDD-0001
create sequence if not exists public.order_number_seq;

create or replace function public.next_order_number()
returns text language sql volatile set search_path = '' as $$
  select 'LP-' || to_char(now() at time zone 'Europe/Lisbon', 'YYYYMMDD')
         || '-' || lpad(nextval('public.order_number_seq')::text, 4, '0');
$$;

alter table public.orders alter column order_number set default public.next_order_number();

-- ── Histórico ─────────────────────────────────────────────────────────────
create table if not exists public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  type text not null check (type in ('created', 'status', 'payment')),
  from_value text,
  to_value text,
  by_email text,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);
alter table public.order_events enable row level security;

drop policy if exists admin_read on public.order_events;
create policy admin_read on public.order_events
  for select to authenticated using (public.is_admin());

create or replace function public.log_order_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  actor text := auth.jwt() ->> 'email';
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, type, to_value, by_email)
    values (new.id, 'created', new.status, actor);
    return new;
  end if;
  if new.status is distinct from old.status then
    insert into public.order_events (order_id, type, from_value, to_value, by_email)
    values (new.id, 'status', old.status, new.status, actor);
  end if;
  if new.payment_status is distinct from old.payment_status then
    insert into public.order_events (order_id, type, from_value, to_value, by_email)
    values (new.id, 'payment', old.payment_status, new.payment_status, actor);
  end if;
  return new;
end;
$$;

-- paid_at acompanha o estado do pagamento
create or replace function public.orders_set_paid_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.payment_status = 'paid' and (tg_op = 'INSERT' or old.payment_status <> 'paid') then
    new.paid_at := coalesce(new.paid_at, now());
  elsif new.payment_status <> 'paid' then
    new.paid_at := null;
  end if;
  return new;
end;
$$;

-- ── Backfill: clientes a partir dos pedidos existentes ────────────────────
-- (antes dos triggers novos, para não gerar histórico falso)
insert into public.customers (name, email, phone, created_at)
select distinct on (lower(btrim(o.customer_email)))
  o.customer_name, lower(btrim(o.customer_email)), o.customer_phone, coalesce(o.created_at, now())
from public.orders o
where o.customer_email like '%@%'
order by lower(btrim(o.customer_email)), o.created_at desc
on conflict (email) do nothing;

update public.orders o
set customer_id = c.id
from public.customers c
where o.customer_id is null and c.email = lower(btrim(o.customer_email));

-- Pedidos antigos vieram do WhatsApp. Enviados/entregues contam como pagos;
-- os restantes ficam "por pagar" para o admin confirmar.
update public.orders
set payment_method = 'whatsapp',
    payment_status = case when status in ('shipped', 'delivered') then 'paid' else 'pending' end,
    paid_at = case when status in ('shipped', 'delivered') then created_at end,
    subtotal = coalesce(subtotal, total)
where payment_method = 'manual' and source = 'manual';

drop trigger if exists orders_paid_at on public.orders;
create trigger orders_paid_at before insert or update on public.orders
  for each row execute function public.orders_set_paid_at();

drop trigger if exists orders_log_event on public.orders;
create trigger orders_log_event after insert or update on public.orders
  for each row execute function public.log_order_event();

-- ── Vista para a lista de clientes (respeita RLS de quem consulta) ────────
create or replace view public.customers_with_stats
with (security_invoker = true) as
select
  c.*,
  count(o.id)::int as orders_count,
  coalesce(sum(o.total) filter (where o.payment_status = 'paid'), 0)::numeric as total_paid,
  max(o.created_at) as last_order_at
from public.customers c
left join public.orders o on o.customer_id = c.id
group by c.id;
