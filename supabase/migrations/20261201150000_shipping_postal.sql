-- Portes: Madeira/Açores a preço fixo e Correio Registado Internacional (pacote postal, até 2 kg).
-- Fonte do correio: Preçário CTT 2026, preços base (balcão), "Correio Registado — Pacote postal".
-- O tarifário de correio não acrescenta IVA (serviço postal universal, isento); o Expresso acrescenta.
-- O checkout compara Expresso e Correio Registado e cobra o mais barato.

alter table public.shipping_zones
  add column if not exists fixed_eur numeric(10,2),                 -- preço final fixo (já com IVA), ignora a tabela
  add column if not exists vat_exempt boolean not null default false; -- true = não somar IVA aos preços desta zona

alter table public.shipping_countries
  add column if not exists postal_zone text references public.shipping_zones(code); -- zona do Correio Registado

-- Madeira e Açores: €12 fixos (a Lusoprint suporta a diferença).
update public.shipping_zones set fixed_eur = 12 where code in ('MAD', 'AZR');

insert into public.shipping_zones (code, name, sort, customs, vat_exempt) values
  ('POST_EU', 'Correio Registado Internacional - Europa', 50, null, true),
  ('POST_RM', 'Correio Registado Internacional - Resto do Mundo', 51, null, true),
  ('POST_US', 'Correio Registado Internacional - Estados Unidos', 52, null, true)
on conflict (code) do update set name = excluded.name, sort = excluded.sort, vat_exempt = excluded.vat_exempt;

delete from public.shipping_rates where zone_code in ('POST_EU', 'POST_RM', 'POST_US');
insert into public.shipping_rates (zone_code, service, max_kg, home_eur) values
  ('POST_EU', 'Correio Registado Internacional', 0.10, 7.30),
  ('POST_EU', 'Correio Registado Internacional', 0.25, 8.60),
  ('POST_EU', 'Correio Registado Internacional', 0.50, 11.10),
  ('POST_EU', 'Correio Registado Internacional', 1.00, 15.55),
  ('POST_EU', 'Correio Registado Internacional', 2.00, 23.35),
  ('POST_RM', 'Correio Registado Internacional', 0.10, 7.35),
  ('POST_RM', 'Correio Registado Internacional', 0.25, 10.10),
  ('POST_RM', 'Correio Registado Internacional', 0.50, 15.10),
  ('POST_RM', 'Correio Registado Internacional', 1.00, 24.75),
  ('POST_RM', 'Correio Registado Internacional', 2.00, 37.90),
  ('POST_US', 'Correio Registado Internacional', 0.10, 9.10),
  ('POST_US', 'Correio Registado Internacional', 0.25, 12.25),
  ('POST_US', 'Correio Registado Internacional', 0.50, 17.95),
  ('POST_US', 'Correio Registado Internacional', 1.00, 28.85),
  ('POST_US', 'Correio Registado Internacional', 2.00, 40.85);

-- Zona do correio por país (lista "Europa" do preçário: UE + países europeus extracomunitários).
update public.shipping_countries set postal_zone = case
  when name = 'Estados Unidos' then 'POST_US'
  when customs = false or name in (
    'Albânia', 'Andorra', 'Bielorússia', 'Bósnia e Herzegovina', 'Ilhas Faroé', 'Guernsey', 'Islândia', 'Jersey',
    'Kosovo', 'Liechtenstein', 'Macedónia do Norte', 'Moldávia', 'Mónaco', 'Montenegro', 'Noruega', 'Reino Unido',
    'Rússia', 'San Marino', 'Sérvia', 'Suíça', 'Turquia', 'Ucrânia', 'Cidade do Vaticano'
  ) then 'POST_EU'
  else 'POST_RM'
end
where name not in ('Portugal', 'Espanha');

notify pgrst, 'reload schema';
