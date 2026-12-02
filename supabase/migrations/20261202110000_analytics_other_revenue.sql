-- Vendas fechadas fora do site (Instagram, WhatsApp, presencial…), escritas à mão no calendário do Analytics.
-- O € do dia = encomendas pagas do admin + other_revenue.
alter table public.daily_activity
  add column if not exists other_revenue numeric(10,2) not null default 0
    check (other_revenue >= 0 and other_revenue <= 1000000);

notify pgrst, 'reload schema';
