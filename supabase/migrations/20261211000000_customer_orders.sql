-- Pedidos de clientes: checkout publico y gestion exclusiva por administradores.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null,
  customer_phone text not null,
  delivery_method text not null check (delivery_method in ('local','national')),
  department text not null,
  city text not null,
  neighborhood text,
  address text not null,
  reference text,
  notes text,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  shipping_cost numeric(12,2),
  total numeric(12,2) not null check (total >= 0),
  status text not null default 'nuevo'
    check (status in ('nuevo','confirmado','preparando','enviado','entregado','cancelado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);

create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_status_created on public.orders(status, created_at desc);
create index if not exists idx_order_items_order on public.order_items(order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Admins can read orders" on public.orders;
create policy "Admins can read orders" on public.orders for select using (public.is_admin());
drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update orders" on public.orders for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can read order items" on public.order_items;
create policy "Admins can read order items" on public.order_items for select using (public.is_admin());

create or replace function public.create_customer_order(
  p_customer_name text,
  p_customer_phone text,
  p_delivery_method text,
  p_department text,
  p_city text,
  p_neighborhood text,
  p_address text,
  p_reference text,
  p_notes text,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_subtotal numeric(12,2) := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
begin
  if length(trim(coalesce(p_customer_name,''))) < 3
     or length(regexp_replace(coalesce(p_customer_phone,''),'[^0-9]','','g')) < 10
     or length(trim(coalesce(p_address,''))) < 5
     or length(trim(coalesce(p_city,''))) < 3
     or length(trim(coalesce(p_department,''))) < 3
     then
    raise exception 'Datos del pedido incompletos o inválidos';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'La lista de productos no es válida';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'El pedido debe contener entre 1 y 30 productos';
  end if;

  if p_delivery_method not in ('local','national') then
    raise exception 'Tipo de entrega inválido';
  end if;

  if p_delivery_method = 'local' and
     (lower(trim(p_city)) <> 'el carmen de chucuri' or lower(trim(p_department)) <> 'santander'
      or length(trim(coalesce(p_neighborhood,''))) < 2) then
    raise exception 'La entrega local requiere barrio y destino en El Carmen de Chucurí, Santander';
  end if;


  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if (v_item->>'product_id') is null or (v_item->>'quantity') !~ '^[0-9]+$' then
      raise exception 'Producto o cantidad inválida';
    end if;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 99 then raise exception 'Cantidad inválida'; end if;
    select * into v_product from public.products
      where id = (v_item->>'product_id')::uuid for share;
    if not found or v_product.stock < v_quantity or v_product.status = 'agotado' then
      raise exception 'Uno de los productos ya no tiene existencias suficientes';
    end if;
    v_subtotal := v_subtotal + (v_product.price * v_quantity);
  end loop;

  v_order_id := gen_random_uuid();
  v_order_number := 'OM-' || to_char(now() at time zone 'America/Bogota','YYMMDD') || '-' || upper(substr(replace(v_order_id::text,'-',''),1,6));

  insert into public.orders (
    id, order_number, customer_name, customer_phone, delivery_method,
    department, city, neighborhood, address, reference, notes,
    subtotal, total, status
  ) values (
    v_order_id, v_order_number, trim(p_customer_name), trim(p_customer_phone), p_delivery_method,
    trim(p_department), trim(p_city), nullif(trim(coalesce(p_neighborhood,'')), ''),
    trim(p_address), nullif(trim(coalesce(p_reference,'')), ''),
    nullif(trim(coalesce(p_notes,'')), ''), v_subtotal, v_subtotal, 'nuevo'
  );

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    insert into public.order_items(order_id, product_id, product_name, quantity, unit_price, line_total)
    values (v_order_id, v_product.id, v_product.name, v_quantity, v_product.price, v_product.price * v_quantity);
  end loop;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_subtotal,
    'items', (
      select jsonb_agg(jsonb_build_object(
        'product_name', product_name,
        'quantity', quantity,
        'unit_price', unit_price,
        'line_total', line_total
      ) order by product_name)
      from public.order_items where order_id = v_order_id
    )
  );
end;
$$;

revoke all on function public.create_customer_order(text,text,text,text,text,text,text,text,text,jsonb) from public;
grant execute on function public.create_customer_order(text,text,text,text,text,text,text,text,text,jsonb) to anon, authenticated;

create or replace function public.admin_update_order_status(p_order_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_status text;
  v_item record;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_status not in ('nuevo','confirmado','preparando','enviado','entregado','cancelado') then
    raise exception 'Estado inválido';
  end if;

  select status into v_old_status from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pedido no encontrado'; end if;

  if (v_old_status = 'entregado' or v_old_status = 'cancelado') then
    raise exception 'Este pedido ya está cerrado';
  end if;
  if v_old_status = 'nuevo' and p_status not in ('confirmado','cancelado') then
    raise exception 'Primero debes confirmar el pedido';
  elsif v_old_status = 'confirmado' and p_status not in ('preparando','cancelado') then
    raise exception 'Desde confirmado puedes pasar a preparación o cancelar';
  elsif v_old_status = 'preparando' and p_status not in ('enviado','cancelado') then
    raise exception 'Desde preparación puedes marcar como enviado o cancelar';
  elsif v_old_status = 'enviado' and p_status not in ('entregado','cancelado') then
    raise exception 'Desde enviado puedes marcar como entregado o cancelar';
  end if;

  if v_old_status = 'nuevo' and p_status = 'confirmado' then
    for v_item in select product_id, quantity from public.order_items where order_id = p_order_id and product_id is not null
    loop
      update public.products set stock = stock - v_item.quantity
      where id = v_item.product_id and stock >= v_item.quantity;
      if not found then raise exception 'Stock insuficiente para confirmar el pedido'; end if;
    end loop;
  elsif v_old_status in ('confirmado','preparando','enviado','entregado') and p_status = 'cancelado' then
    for v_item in select product_id, quantity from public.order_items where order_id = p_order_id and product_id is not null
    loop
      update public.products set stock = stock + v_item.quantity
      where id = v_item.product_id;
    end loop;
  end if;

  update public.orders set status = p_status, updated_at = now() where id = p_order_id;
end;
$$;

revoke all on function public.admin_update_order_status(uuid,text) from public;
grant execute on function public.admin_update_order_status(uuid,text) to authenticated;
