-- ============================================================
-- Revisión rápida de productos
-- Marca qué productos ya fueron revisados (nombre y categoría)
-- en /admin/productos/revision. Ejecuta esto en el SQL Editor.
-- ============================================================
alter table public.products
  add column if not exists revisado boolean not null default false;

create index if not exists idx_products_revisado
  on public.products (revisado)
  where revisado = false;
