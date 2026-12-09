-- OroMielMakeUp: restrict administrative writes to the single store administrator.
-- Before applying this migration:
-- 1. Set app_metadata.store_role = "admin" for the one approved Supabase Auth user.
-- 2. Set ADMIN_USER_ID to that same user's UUID in the server environment.
-- app_metadata is managed with the Supabase service role/dashboard and cannot be
-- changed by the user through ordinary user_metadata updates.

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    ((select auth.jwt()) -> 'app_metadata' ->> 'store_role') = 'admin',
    false
  );
$$;

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

-- Remove policies that previously granted every authenticated account write access.
drop policy if exists "Authenticated users can manage categories" on public.categories;
drop policy if exists "Authenticated users can manage products" on public.products;
drop policy if exists "Authenticated users can manage product images" on public.product_images;
drop policy if exists "Authenticated users can manage promotions" on public.promotions;
drop policy if exists "Authenticated users can manage testimonials" on public.testimonials;
drop policy if exists "Authenticated users can update settings" on public.settings;
drop policy if exists "Authenticated users can read activity log" on public.activity_log;
drop policy if exists "Authenticated users can insert activity log" on public.activity_log;

-- Public SELECT policies remain in place for the storefront.
create policy "Store administrator manages categories"
  on public.categories for all to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

create policy "Store administrator manages products"
  on public.products for all to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

create policy "Store administrator manages product images"
  on public.product_images for all to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

create policy "Store administrator manages promotions"
  on public.promotions for all to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

create policy "Store administrator manages testimonials"
  on public.testimonials for all to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

create policy "Store administrator manages settings"
  on public.settings for all to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

create policy "Store administrator manages activity log"
  on public.activity_log for all to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));
