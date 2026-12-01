-- Decisão de 01/12/2026: o Correio Registado Internacional ficou barato demais para o que querem cobrar.
-- Volta a valer só a tabela CTT Expresso (+IVA) para o estrangeiro. Madeira/Açores continuam a €12 fixos.
-- As zonas POST_* ficam guardadas mas inativas; para religar: update ... set active = true.
update public.shipping_zones set active = false where code in ('POST_EU', 'POST_RM', 'POST_US');
