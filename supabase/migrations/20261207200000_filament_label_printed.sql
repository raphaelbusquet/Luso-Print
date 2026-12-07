-- Etiquetas impressas: a app marca quando a etiqueta foi para a impressão, para o ecrã Etiquetas
-- já trazer selecionadas só as que faltam (várias numa folha A4, 18 por folha).
alter table public.filament_spools add column if not exists label_printed_at timestamptz;
