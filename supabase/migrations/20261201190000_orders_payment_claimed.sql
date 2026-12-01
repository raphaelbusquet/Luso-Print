-- "Já fiz o pagamento": o cliente avisa na página da encomenda (MB WAY / transferência).
-- A encomenda continua "Por pagar" até o admin confirmar; só então o cliente recebe "Pagamento confirmado".
alter table public.orders add column if not exists payment_claimed_at timestamptz;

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
  if new.payment_claimed_at is not null and old.payment_claimed_at is null then
    insert into public.order_events (order_id, type, from_value, to_value, by_email)
    values (new.id, 'payment', new.payment_status, 'claimed', coalesce(actor, new.customer_email));
  end if;
  return new;
end;
$$;
revoke all on function public.log_order_event() from public, anon, authenticated;

notify pgrst, 'reload schema';
