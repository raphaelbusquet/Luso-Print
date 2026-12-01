-- Reembolsos automáticos pelo Stripe (evento charge.refunded no stripe-webhook).
-- stripe_payment_intent liga o reembolso (Charge) à encomenda; refunded_amount guarda o valor devolvido.
alter table public.orders
  add column if not exists stripe_payment_intent text,
  add column if not exists refunded_amount numeric(10,2);

create index if not exists orders_stripe_payment_intent_idx on public.orders (stripe_payment_intent)
  where stripe_payment_intent is not null;

notify pgrst, 'reload schema';
