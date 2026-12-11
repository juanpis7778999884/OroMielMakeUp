-- Fases 8 y 9: automatizaciones internas, auditoría y permisos por rol.
-- Las alertas son internas al panel; no se envían SMS ni correos externos.

create table if not exists public.admin_access (
  user_id uuid primary key references public.admins(user_id) on delete cascade,
  role text not null default 'owner'
    check (role in ('owner','manager','orders','inventory','catalog','viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.admin_access(user_id, role)
select user_id, 'owner' from public.admins
on conflict (user_id) do nothing;

create or replace function public.admin_has_permission(p_permission text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.admin_access a
    where a.user_id = auth.uid()
      and case a.role
        when 'owner' then true
        when 'manager' then p_permission in ('view_admin','manage_orders','manage_inventory','manage_catalog','manage_customers','view_audit')
        when 'orders' then p_permission in ('view_admin','manage_orders','manage_customers')
        when 'inventory' then p_permission in ('view_admin','manage_inventory')
        when 'catalog' then p_permission in ('view_admin','manage_catalog')
        when 'viewer' then p_permission in ('view_admin','view_audit')
        else false
      end
  );
$$;
revoke all on function public.admin_has_permission(text) from public;
grant execute on function public.admin_has_permission(text) to authenticated;

create or replace function public.admin_is_owner()
returns boolean language sql stable security definer set search_path = public
as $$ select public.admin_has_permission('manage_admins'); $$;
revoke all on function public.admin_is_owner() from public;
grant execute on function public.admin_is_owner() to authenticated;

alter table public.admin_access enable row level security;
drop policy if exists "Owners can read admin access" on public.admin_access;
create policy "Owners can read admin access" on public.admin_access
  for select using (public.admin_is_owner() or user_id = auth.uid());

-- Audit trail: snapshots of the fields that matter for business operations.
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  entity_type text not null,
  entity_id text,
  action text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_audit_logs_created on public.admin_audit_logs(created_at desc);
create index if not exists idx_admin_audit_logs_entity on public.admin_audit_logs(entity_type, entity_id, created_at desc);
alter table public.admin_audit_logs enable row level security;
drop policy if exists "Admins can read audit logs" on public.admin_audit_logs;
create policy "Admins can read audit logs" on public.admin_audit_logs
  for select using (public.admin_has_permission('view_audit'));

create or replace function public.capture_admin_audit()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_action text;
  v_id text;
  v_changed boolean := false;
begin
  if tg_op = 'INSERT' then
    v_before := null;
    v_after := to_jsonb(new);
    v_action := 'created';
    v_id := coalesce(v_after->>'id', v_after->>'order_id', v_after->>'user_id');
    v_changed := true;
  elsif tg_op = 'UPDATE' then
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
    v_id := coalesce(v_after->>'id', v_after->>'order_id', v_after->>'user_id');
    if tg_table_name = 'products' then
      v_changed := old.name is distinct from new.name
        or old.price is distinct from new.price
        or old.compare_at_price is distinct from new.compare_at_price
        or old.stock is distinct from new.stock
        or old.status is distinct from new.status;
      v_action := 'product_updated';
    elsif tg_table_name = 'orders' then
      v_changed := old.status is distinct from new.status
        or old.payment_method is distinct from new.payment_method
        or old.payment_status is distinct from new.payment_status
        or old.shipping_cost is distinct from new.shipping_cost
        or old.total is distinct from new.total
        or old.archived_at is distinct from new.archived_at;
      v_action := 'order_updated';
    elsif tg_table_name = 'customers' then
      v_changed := old.notes is distinct from new.notes
        or old.tags is distinct from new.tags
        or old.email is distinct from new.email
        or old.phone is distinct from new.phone;
      v_action := 'customer_updated';
    end if;
  end if;

  if v_changed then
    insert into public.admin_audit_logs(actor_id, entity_type, entity_id, action, before_data, after_data)
    values (
      auth.uid(), tg_table_name, v_id, v_action,
      case when v_before is null then null else
        case tg_table_name
          when 'products' then jsonb_build_object('name',v_before->'name','price',v_before->'price','compare_at_price',v_before->'compare_at_price','stock',v_before->'stock','status',v_before->'status')
          when 'orders' then jsonb_build_object('status',v_before->'status','payment_method',v_before->'payment_method','payment_status',v_before->'payment_status','shipping_cost',v_before->'shipping_cost','total',v_before->'total','archived_at',v_before->'archived_at')
          else jsonb_build_object('notes',v_before->'notes','tags',v_before->'tags','email',v_before->'email','phone',v_before->'phone')
        end end,
      case tg_table_name
        when 'products' then jsonb_build_object('name',v_after->'name','price',v_after->'price','compare_at_price',v_after->'compare_at_price','stock',v_after->'stock','status',v_after->'status')
        when 'orders' then jsonb_build_object('status',v_after->'status','payment_method',v_after->'payment_method','payment_status',v_after->'payment_status','shipping_cost',v_after->'shipping_cost','total',v_after->'total','archived_at',v_after->'archived_at')
        else jsonb_build_object('notes',v_after->'notes','tags',v_after->'tags','email',v_after->'email','phone',v_after->'phone')
      end
    );
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_products on public.products;
create trigger trg_audit_products after update on public.products for each row execute function public.capture_admin_audit();
drop trigger if exists trg_audit_orders on public.orders;
create trigger trg_audit_orders after update on public.orders for each row execute function public.capture_admin_audit();
drop trigger if exists trg_audit_customers on public.customers;
create trigger trg_audit_customers after update on public.customers for each row execute function public.capture_admin_audit();

-- Notifications center.
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  notification_type text not null check (notification_type in ('new_order','low_stock','pending_order','inactive_customer','system')),
  title text not null,
  message text not null,
  entity_type text,
  entity_id text,
  dedupe_key text not null unique,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_notifications_unread on public.admin_notifications(created_at desc) where read_at is null;
alter table public.admin_notifications enable row level security;
drop policy if exists "Admins can read notifications" on public.admin_notifications;
create policy "Admins can read notifications" on public.admin_notifications
  for select using (public.admin_has_permission('view_admin'));
drop policy if exists "Admins can update notifications" on public.admin_notifications;
create policy "Admins can update notifications" on public.admin_notifications
  for update using (public.admin_has_permission('view_admin'))
  with check (public.admin_has_permission('view_admin'));

create or replace function public.notify_new_order()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.admin_notifications(notification_type,title,message,entity_type,entity_id,dedupe_key)
  values ('new_order','Nuevo pedido recibido',
    'El pedido ' || new.order_number || ' de ' || new.customer_name || ' está pendiente de gestión.',
    'order',new.id::text,'new-order:' || new.id::text)
  on conflict (dedupe_key) do nothing;
  return new;
end;
$$;
drop trigger if exists trg_notify_new_order on public.orders;
create trigger trg_notify_new_order after insert on public.orders for each row execute function public.notify_new_order();

create or replace function public.notify_low_stock()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.stock <= 5 and (old.stock > 5 or (old.stock > 0 and new.stock = 0)) then
    insert into public.admin_notifications(notification_type,title,message,entity_type,entity_id,dedupe_key)
    values (
      'low_stock',
      case when new.stock = 0 then 'Producto agotado' else 'Inventario bajo' end,
      new.name || ' tiene ' || new.stock || ' unidades disponibles.',
      'product',new.id::text,
      'low-stock:' || new.id::text || ':' || new.stock::text || ':' || to_char(now(),'YYYYMMDD')
    ) on conflict (dedupe_key) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_notify_low_stock on public.products;
create trigger trg_notify_low_stock after update of stock on public.products for each row execute function public.notify_low_stock();

-- Genera recordatorios diarios idempotentes al abrir el centro de notificaciones.
create or replace function public.admin_generate_automation_notifications()
returns integer language plpgsql security definer set search_path = public
as $$
declare v_count integer := 0; v_rows integer;
begin
  if not public.admin_has_permission('view_admin') then raise exception 'No autorizado'; end if;

  insert into public.admin_notifications(notification_type,title,message,entity_type,entity_id,dedupe_key)
  select 'pending_order','Pedido pendiente de atención',
    'El pedido ' || o.order_number || ' lleva más de 24 horas sin confirmar.',
    'order',o.id::text,'pending-order:' || o.id::text || ':' || current_date::text
  from public.orders o
  where o.status = 'nuevo' and o.created_at < now() - interval '24 hours'
  on conflict (dedupe_key) do nothing;
  get diagnostics v_rows = row_count; v_count := v_count + v_rows;

  insert into public.admin_notifications(notification_type,title,message,entity_type,entity_id,dedupe_key)
  select 'pending_order','Pedido detenido en proceso',
    'El pedido ' || o.order_number || ' lleva más de 48 horas en estado ' || o.status || '.',
    'order',o.id::text,'stalled-order:' || o.id::text || ':' || current_date::text
  from public.orders o
  where o.status in ('confirmado','preparando') and o.updated_at < now() - interval '48 hours'
  on conflict (dedupe_key) do nothing;
  get diagnostics v_rows = row_count; v_count := v_count + v_rows;

  insert into public.admin_notifications(notification_type,title,message,entity_type,entity_id,dedupe_key)
  select 'inactive_customer','Cliente sin actividad reciente',
    c.full_name || ' no registra compras en los últimos 90 días.',
    'customer',c.id::text,'inactive-customer:' || c.id::text || ':' || current_date::text
  from public.customers c
  where c.last_order_at < now() - interval '90 days'
  on conflict (dedupe_key) do nothing;
  get diagnostics v_rows = row_count; v_count := v_count + v_rows;

  return v_count;
end;
$$;
revoke all on function public.admin_generate_automation_notifications() from public;
grant execute on function public.admin_generate_automation_notifications() to authenticated;

create or replace function public.admin_mark_notification_read(p_notification_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.admin_has_permission('view_admin') then raise exception 'No autorizado'; end if;
  update public.admin_notifications set read_at = now() where id = p_notification_id;
  if not found then raise exception 'Notificación no encontrada'; end if;
end;
$$;
revoke all on function public.admin_mark_notification_read(uuid) from public;
grant execute on function public.admin_mark_notification_read(uuid) to authenticated;

-- Gestión de miembros: solo un owner puede asignar o cambiar roles.
create or replace function public.admin_set_member_role(p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.admin_is_owner() then raise exception 'Solo un propietario puede gestionar permisos'; end if;
  if p_role not in ('owner','manager','orders','inventory','catalog','viewer') then raise exception 'Rol inválido'; end if;
  if not exists(select 1 from auth.users where id = p_user_id) then raise exception 'No existe ese usuario en Authentication'; end if;
  if exists(select 1 from public.admin_access where user_id=p_user_id and role='owner')
    and p_role <> 'owner'
    and (select count(*) from public.admin_access where role='owner') <= 1 then
    raise exception 'Debe existir al menos un propietario. Promueve otro usuario antes de cambiar este rol.';
  end if;
  insert into public.admins(user_id) values(p_user_id) on conflict do nothing;
  insert into public.admin_access(user_id,role) values(p_user_id,p_role)
  on conflict(user_id) do update set role=excluded.role, updated_at=now();
end;
$$;
revoke all on function public.admin_set_member_role(uuid,text) from public;
grant execute on function public.admin_set_member_role(uuid,text) to authenticated;

-- Aplicar permisos de catálogo e inventario también en la base de datos.
drop policy if exists "Admins can manage products" on public.products;
create policy "Admins can read all products" on public.products for select
  using (public.admin_has_permission('view_admin'));
create policy "Admins can insert products" on public.products for insert
  with check (public.admin_has_permission('manage_catalog'));
create policy "Admins can update products" on public.products for update
  using (public.admin_has_permission('manage_catalog'))
  with check (public.admin_has_permission('manage_catalog'));
create policy "Admins can delete products" on public.products for delete
  using (public.admin_has_permission('manage_catalog'));

drop policy if exists "Admins can manage categories" on public.categories;
create policy "Admins can manage categories" on public.categories for all
  using (public.admin_has_permission('manage_catalog'))
  with check (public.admin_has_permission('manage_catalog'));

drop policy if exists "Admins can manage product images" on public.product_images;
create policy "Admins can manage product images" on public.product_images for all
  using (public.admin_has_permission('manage_catalog'))
  with check (public.admin_has_permission('manage_catalog'));

drop policy if exists "Admins can manage customers" on public.customers;
create policy "Admins can manage customers" on public.customers for all
  using (public.admin_has_permission('manage_customers'))
  with check (public.admin_has_permission('manage_customers'));

-- Limitar también la configuración comercial al equipo de catálogo/propietarios.
drop policy if exists "Admins can manage promotions" on public.promotions;
create policy "Admins can manage promotions" on public.promotions for all
  using (public.admin_has_permission('manage_catalog'))
  with check (public.admin_has_permission('manage_catalog'));
drop policy if exists "Admins can manage testimonials" on public.testimonials;
create policy "Admins can manage testimonials" on public.testimonials for all
  using (public.admin_has_permission('manage_catalog'))
  with check (public.admin_has_permission('manage_catalog'));
drop policy if exists "Admins can update settings" on public.settings;
create policy "Admins can update settings" on public.settings for all
  using (public.admin_has_permission('manage_catalog'))
  with check (public.admin_has_permission('manage_catalog'));

-- Permisos de pedidos e inventario: las consultas siguen siendo visibles para admins;
-- las operaciones sensibles se validan dentro de las funciones RPC.
create or replace function public.admin_adjust_product_stock(
  p_product_id uuid, p_quantity_change integer, p_reason text
) returns integer language plpgsql security definer set search_path = public
as $$
declare v_before integer; v_after integer; v_reason text; v_type text;
begin
  if not public.admin_has_permission('manage_inventory') then raise exception 'No tienes permiso para gestionar inventario'; end if;
  if p_quantity_change is null or p_quantity_change = 0 or abs(p_quantity_change) > 10000 then raise exception 'Cantidad inválida'; end if;
  v_reason := nullif(trim(coalesce(p_reason,'')),'');
  if v_reason is null or length(v_reason)>250 then raise exception 'Escribe un motivo de máximo 250 caracteres'; end if;
  select stock into v_before from public.products where id=p_product_id for update;
  if not found then raise exception 'Producto no encontrado'; end if;
  v_after := v_before + p_quantity_change;
  if v_after < 0 then raise exception 'No hay existencias suficientes'; end if;
  update public.products set stock=v_after,status=case when v_after=0 then 'agotado' when status='agotado' then 'activo' else status end,updated_at=now() where id=p_product_id;
  v_type := case when p_quantity_change>0 then 'entrada' else 'salida' end;
  insert into public.inventory_movements(product_id,quantity_change,stock_before,stock_after,movement_type,reason,created_by)
  values(p_product_id,p_quantity_change,v_before,v_after,v_type,v_reason,auth.uid());
  return v_after;
end;
$$;
revoke all on function public.admin_adjust_product_stock(uuid,integer,text) from public;
grant execute on function public.admin_adjust_product_stock(uuid,integer,text) to authenticated;


-- Guards de base de datos: impiden saltarse los permisos llamando RPC o mutando tablas directamente.
create or replace function public.guard_admin_sensitive_changes()
returns trigger language plpgsql security definer set search_path = public
as $
begin
  -- Operaciones internas sin usuario autenticado (p. ej. procesos de sistema).
  if auth.uid() is null then return new; end if;

  if tg_table_name = 'products' then
    if old.name is distinct from new.name
      or old.slug is distinct from new.slug
      or old.description is distinct from new.description
      or old.ingredients is distinct from new.ingredients
      or old.brand is distinct from new.brand
      or old.price is distinct from new.price
      or old.compare_at_price is distinct from new.compare_at_price
      or old.category_id is distinct from new.category_id
      or old.is_featured is distinct from new.is_featured
      or old.is_bestseller is distinct from new.is_bestseller then
      if not public.admin_has_permission('manage_catalog') then
        raise exception 'No tienes permiso para modificar el catálogo o los precios';
      end if;
    end if;
    if old.stock is distinct from new.stock or old.status is distinct from new.status then
      if not (public.admin_has_permission('manage_inventory')
        or public.admin_has_permission('manage_orders')
        or public.admin_has_permission('manage_catalog')) then
        raise exception 'No tienes permiso para modificar existencias';
      end if;
    end if;
  elsif tg_table_name = 'orders' then
    if old.status is distinct from new.status
      or old.payment_method is distinct from new.payment_method
      or old.payment_status is distinct from new.payment_status
      or old.shipping_cost is distinct from new.shipping_cost
      or old.total is distinct from new.total
      or old.archived_at is distinct from new.archived_at then
      if not public.admin_has_permission('manage_orders') then
        raise exception 'No tienes permiso para gestionar pedidos';
      end if;
    end if;
  elsif tg_table_name = 'customers' then
    if old.notes is distinct from new.notes or old.tags is distinct from new.tags
      or old.email is distinct from new.email or old.phone is distinct from new.phone then
      if not public.admin_has_permission('manage_customers') then
        raise exception 'No tienes permiso para modificar clientes';
      end if;
    end if;
  end if;
  return new;
end;
$;

drop trigger if exists trg_guard_products on public.products;
create trigger trg_guard_products before update on public.products
for each row execute function public.guard_admin_sensitive_changes();
drop trigger if exists trg_guard_orders on public.orders;
create trigger trg_guard_orders before update on public.orders
for each row execute function public.guard_admin_sensitive_changes();
drop trigger if exists trg_guard_customers on public.customers;
create trigger trg_guard_customers before update on public.customers
for each row execute function public.guard_admin_sensitive_changes();

-- Las funciones de pedido existentes mantienen sus validaciones transaccionales;
-- esta capa comprueba permiso antes de invocarlas desde el endpoint.
