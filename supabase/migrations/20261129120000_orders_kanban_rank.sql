-- Posição manual dos cartões no Kanban (menor = mais acima na coluna).
-- Pedidos novos entram no topo: o default é o "tempo negativo" da criação.
alter table public.orders
  add column if not exists kanban_rank double precision;

update public.orders
set kanban_rank = -extract(epoch from coalesce(created_at, now()))
where kanban_rank is null;

alter table public.orders
  alter column kanban_rank set default (-extract(epoch from now())),
  alter column kanban_rank set not null;
