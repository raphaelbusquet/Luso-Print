-- Aba Analytics do admin.
-- daily_activity: mensagens enviadas por dia (preenchidas à mão no calendário).
-- analytics_goals: metas de cada mês (um registo por mês; um mês sem registo usa o anterior).
-- O faturamento vem das encomendas pagas (orders), calculado no admin.

create table if not exists public.daily_activity (
  day date primary key,
  messages_sent integer not null default 0 check (messages_sent >= 0 and messages_sent <= 100000),
  updated_by text,
  updated_at timestamptz not null default now()
);

create table if not exists public.analytics_goals (
  month date primary key check (extract(day from month) = 1),
  daily_revenue_goal numeric(10,2) not null default 100 check (daily_revenue_goal >= 0),
  daily_messages_goal integer not null default 100 check (daily_messages_goal >= 0),
  monthly_revenue_goal numeric(10,2) not null default 2000 check (monthly_revenue_goal >= 0),
  updated_at timestamptz not null default now()
);

alter table public.daily_activity enable row level security;
alter table public.analytics_goals enable row level security;

drop policy if exists "daily_activity admin" on public.daily_activity;
create policy "daily_activity admin" on public.daily_activity
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "analytics_goals admin" on public.analytics_goals;
create policy "analytics_goals admin" on public.analytics_goals
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Metas do quadro branco: 100 mensagens/dia, €100/dia, €2.000/mês.
insert into public.analytics_goals (month, daily_revenue_goal, daily_messages_goal, monthly_revenue_goal)
values ('2026-12-01', 100, 100, 2000)
on conflict (month) do nothing;

notify pgrst, 'reload schema';
