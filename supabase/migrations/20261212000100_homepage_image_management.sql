-- Gestión de imágenes de la página de inicio. Usa el bucket público promotion-images.
create table if not exists public.homepage_images (
 id uuid primary key default gen_random_uuid(),
 title text not null default '',
 image_url text not null,
 sort_order integer not null default 0,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create index if not exists idx_homepage_images_active_order on public.homepage_images(is_active,sort_order);
alter table public.homepage_images enable row level security;
drop policy if exists "Public can view active homepage images" on public.homepage_images;
create policy "Public can view active homepage images" on public.homepage_images for select using (is_active=true);
drop policy if exists "Catalog admins manage homepage images" on public.homepage_images;
create policy "Catalog admins manage homepage images" on public.homepage_images for all
 using (public.admin_has_permission('manage_catalog'))
 with check (public.admin_has_permission('manage_catalog'));
grant select on public.homepage_images to anon, authenticated;
grant insert,update,delete on public.homepage_images to authenticated;
