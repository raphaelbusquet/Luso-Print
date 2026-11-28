-- Fase 2: consentimento na lista de e-mails (checkout e formulário da newsletter).
alter table public.newsletter
  add column if not exists status text not null default 'subscribed'
    check (status in ('subscribed', 'unsubscribed')),
  add column if not exists consent_at timestamptz,
  add column if not exists source text not null default 'newsletter_form'
    check (source in ('newsletter_form', 'checkout', 'admin', 'import')),
  add column if not exists customer_id uuid references public.customers(id) on delete set null,
  add column if not exists unsubscribed_at timestamptz,
  add column if not exists resend_contact_id text;

update public.newsletter set consent_at = created_at where consent_at is null;
