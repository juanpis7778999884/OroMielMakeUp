-- ============================================================
-- Borradores de producto (importación masiva de fotos)
-- ------------------------------------------------------------
-- Los productos importados entran como borrador (is_draft = true):
-- NO se ven en la tienda hasta que les pongas precio y los publiques
-- desde /admin/productos/borradores.
-- Ejecuta este archivo en el SQL Editor de Supabase.
-- ============================================================

alter table public.products
  add column if not exists is_draft boolean not null default false;

create index if not exists idx_products_draft
  on public.products (is_draft) where is_draft = true;

-- El público no ve borradores
drop policy if exists "Public can view non-agotado products" on public.products;
create policy "Public can view non-agotado products"
  on public.products for select
  using (status <> 'agotado' and stock > 0 and not is_draft);

drop policy if exists "Public can view product images" on public.product_images;
create policy "Public can view product images"
  on public.product_images for select
  using (
    exists (
      select 1 from public.products
      where products.id = product_images.product_id
        and products.status <> 'agotado'
        and products.stock > 0
        and not products.is_draft
    )
  );
