-- Baseline: schema que já existia no projeto antes de haver migrations no repo
-- (lido do catálogo em 2026-11-28). Idempotente: não altera nada se já existir.
-- Políticas RLS antigas ficam documentadas aqui e são substituídas na migration seguinte.

create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  items jsonb not null default '[]'::jsonb,
  total numeric not null default 0,
  notes text,
  status text not null default 'received',
  created_at timestamptz default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  email text not null,
  used boolean not null default false,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_verifications (
  email text primary key,
  code text not null,
  expires_at timestamptz not null
);

create table if not exists public.material_colors (
  material text not null,
  color text not null,
  available boolean not null default true,
  primary key (material, color)
);

create table if not exists public.stock_notifications (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  material text not null,
  color text not null,
  product_id text not null,
  product_name text,
  created_at timestamptz default now()
);

create table if not exists public.generated_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  image_url text not null,
  name text,
  letra_color text,
  nome_color text,
  size integer,
  mono boolean default false,
  created_at timestamptz default now()
);

alter table public.orders enable row level security;
alter table public.coupons enable row level security;
alter table public.newsletter enable row level security;
alter table public.newsletter_verifications enable row level security;
alter table public.material_colors enable row level security;
alter table public.stock_notifications enable row level security;
alter table public.generated_images enable row level security;

-- Database Webhooks existentes (criados no painel; o header leva a service key,
-- por isso NÃO são recriados por migration):
--   orders          after insert/update → functions/v1/quick-worker  (código: functions/notify-order-status)
--   material_colors after update        → functions/v1/swift-action  (código: functions/notify-stock)

-- Bucket público 'generated-images' (caminho {user_id}/{timestamp}.png).
