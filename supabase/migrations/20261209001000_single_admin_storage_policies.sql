-- Restrict Storage writes to the single store administrator.
-- Public image reads remain enabled because storefront product imagery is public.

drop policy if exists "Authenticated users can upload product images" on storage.objects;
drop policy if exists "Authenticated users can delete product images" on storage.objects;
drop policy if exists "Authenticated users can upload promotion images" on storage.objects;
drop policy if exists "Authenticated users can delete promotion images" on storage.objects;

create policy "Store administrator uploads product images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (select public.is_store_admin())
  );

create policy "Store administrator deletes product images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (select public.is_store_admin())
  );

create policy "Store administrator uploads promotion images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'promotion-images'
    and (select public.is_store_admin())
  );

create policy "Store administrator deletes promotion images"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'promotion-images'
    and (select public.is_store_admin())
  );
