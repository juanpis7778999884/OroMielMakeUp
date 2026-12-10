-- ============================================================
-- Seguridad: solo los administradores pueden escribir
-- ------------------------------------------------------------
-- Antes, cualquier usuario autenticado (auth.role() = 'authenticated')
-- podía editar productos, precios y ajustes. Si el registro público de
-- Supabase estaba activo, cualquiera podía crearse una cuenta y ser admin.
--
-- Ahora existe una tabla `admins` y solo esos usuarios pueden escribir.
-- Ejecuta este archivo en el SQL Editor de Supabase.
--
-- IMPORTANTE (además de esta migración):
--   Supabase > Authentication > Sign In / Providers > desactiva
--   "Allow new users to sign up". Crea tus admins manualmente en
--   Authentication > Users y agrégalos con:
--     insert into public.admins (user_id)
--       select id from auth.users where email = 'tu@correo.com';
-- ============================================================

-- 1. Tabla de administradores
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

-- Cada usuario puede ver únicamente su propia fila (nadie puede escribir desde el cliente).
drop policy if exists "Users can read own admin row" on public.admins;
create policy "Users can read own admin row"
  on public.admins for select
  using (user_id = auth.uid());

-- Los usuarios que ya existen hoy se vuelven admins para no perder acceso.
-- Revisa Authentication > Users y elimina de `admins` a quien no deba estar.
insert into public.admins (user_id)
  select id from auth.users
  on conflict do nothing;

-- 2. Función auxiliar
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 3. Reemplazar las políticas "authenticated" por "admin"
-- Categories
drop policy if exists "Authenticated users can manage categories" on categories;
create policy "Admins can manage categories"
  on categories for all
  using (public.is_admin())
  with check (public.is_admin());

-- Products
drop policy if exists "Authenticated users can manage products" on products;
create policy "Admins can manage products"
  on products for all
  using (public.is_admin())
  with check (public.is_admin());

-- Product images
drop policy if exists "Authenticated users can manage product images" on product_images;
create policy "Admins can manage product images"
  on product_images for all
  using (public.is_admin())
  with check (public.is_admin());

-- Promotions
drop policy if exists "Authenticated users can manage promotions" on promotions;
create policy "Admins can manage promotions"
  on promotions for all
  using (public.is_admin())
  with check (public.is_admin());

-- Testimonials
drop policy if exists "Authenticated users can manage testimonials" on testimonials;
create policy "Admins can manage testimonials"
  on testimonials for all
  using (public.is_admin())
  with check (public.is_admin());

-- Settings
drop policy if exists "Authenticated users can update settings" on settings;
create policy "Admins can update settings"
  on settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- Activity log
drop policy if exists "Authenticated users can read activity log" on activity_log;
drop policy if exists "Authenticated users can insert activity log" on activity_log;
create policy "Admins can read activity log"
  on activity_log for select
  using (public.is_admin());
create policy "Admins can insert activity log"
  on activity_log for insert
  with check (public.is_admin());

-- 4. Storage: solo admins suben/borran imágenes
drop policy if exists "Authenticated users can upload product images" on storage.objects;
drop policy if exists "Authenticated users can delete product images" on storage.objects;
drop policy if exists "Authenticated users can upload promotion images" on storage.objects;
drop policy if exists "Authenticated users can delete promotion images" on storage.objects;

create policy "Admins can upload product images"
  on storage.objects for insert
  with check (bucket_id = 'product-images' and public.is_admin());

create policy "Admins can delete product images"
  on storage.objects for delete
  using (bucket_id = 'product-images' and public.is_admin());

create policy "Admins can upload promotion images"
  on storage.objects for insert
  with check (bucket_id = 'promotion-images' and public.is_admin());

create policy "Admins can delete promotion images"
  on storage.objects for delete
  using (bucket_id = 'promotion-images' and public.is_admin());

-- 5. Límites en los buckets: 5 MB y solo imágenes
update storage.buckets
  set file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif']
  where id in ('product-images', 'promotion-images');

-- 6. Endurecer la función de métricas (search_path fijo)
create or replace function increment_product_metric(p_id uuid, p_column text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_column = 'views' then
    update products set views = views + 1 where id = p_id;
  elsif p_column = 'whatsapp_clicks' then
    update products set whatsapp_clicks = whatsapp_clicks + 1 where id = p_id;
  end if;
end;
$$;
