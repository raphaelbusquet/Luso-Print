-- Admin pode adicionar e-mails à newsletter (origem 'admin', com consentimento confirmado).
drop policy if exists admin_insert on public.newsletter;
create policy admin_insert on public.newsletter
  for insert to authenticated
  with check (public.is_admin());
