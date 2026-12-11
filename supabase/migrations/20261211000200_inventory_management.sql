-- Fase 4: inventario y trazabilidad de movimientos.
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  quantity_change integer not null check (quantity_change <> 0),
  stock_before integer not null check (stock_before >= 0),
  stock_after integer not null check (stock_after >= 0),
  movement_type text not null check (movement_type in ('entrada','salida','ajuste','venta','devolucion')),
  reason text,
  order_id uuid references public.orders(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_inventory_movements_product_date
  on public.inventory_movements(product_id, created_at desc);
create index if not exists idx_inventory_movements_date
  on public.inventory_movements(created_at desc);

alter table public.inventory_movements enable row level security;
drop policy if exists "Admins can read inventory movements" on public.inventory_movements;
create policy "Admins can read inventory movements"
  on public.inventory_movements for select using (public.is_admin());

create or replace function public.admin_adjust_product_stock(
  p_product_id uuid,
  p_quantity_change integer,
  p_reason text
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before integer;
  v_after integer;
  v_type text;
  v_reason text;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_quantity_change is null or p_quantity_change = 0 or abs(p_quantity_change) > 10000 then
    raise exception 'La cantidad debe ser distinta de cero y no superar 10000 unidades';
  end if;
  v_reason := nullif(trim(coalesce(p_reason, '')), '');
  if v_reason is null or length(v_reason) > 250 then
    raise exception 'Escribe un motivo de máximo 250 caracteres';
  end if;

  select stock into v_before from public.products where id = p_product_id for update;
  if not found then raise exception 'Producto no encontrado'; end if;
  v_after := v_before + p_quantity_change;
  if v_after < 0 then raise exception 'No hay existencias suficientes para realizar esa salida'; end if;

  update public.products
    set stock = v_after,
        status = case when v_after = 0 then 'agotado' when status = 'agotado' then 'activo' else status end,
        updated_at = now()
  where id = p_product_id;

  v_type := case when p_quantity_change > 0 then 'entrada' else 'salida' end;
  insert into public.inventory_movements(
    product_id, quantity_change, stock_before, stock_after,
    movement_type, reason, created_by
  ) values (
    p_product_id, p_quantity_change, v_before, v_after,
    v_type, v_reason, auth.uid()
  );
  return v_after;
end;
$$;

revoke all on function public.admin_adjust_product_stock(uuid, integer, text) from public;
grant execute on function public.admin_adjust_product_stock(uuid, integer, text) to authenticated;

-- Registrar en el kardex los descuentos por confirmación y las devoluciones por cancelación.
create or replace function public.record_order_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
  v_before integer;
  v_after integer;
  v_change integer;
  v_type text;
begin
  if old.status = new.status then return new; end if;

  if old.status = 'nuevo' and new.status = 'confirmado' then
    for v_item in
      select product_id, quantity from public.order_items
      where order_id = new.id and product_id is not null
    loop
      select stock into v_after from public.products where id = v_item.product_id;
      if found then
        v_before := v_after + v_item.quantity;
        insert into public.inventory_movements(
          product_id, quantity_change, stock_before, stock_after,
          movement_type, reason, order_id, created_by
        ) values (
          v_item.product_id, -v_item.quantity, v_before, v_after,
          'venta', 'Descuento por confirmación del pedido ' || new.order_number,
          new.id, auth.uid()
        );
      end if;
    end loop;
  elsif old.status in ('confirmado','preparando','enviado') and new.status = 'cancelado' then
    for v_item in
      select product_id, quantity from public.order_items
      where order_id = new.id and product_id is not null
    loop
      select stock into v_before from public.products where id = v_item.product_id;
      if found then
        v_after := v_before + v_item.quantity;
        insert into public.inventory_movements(
          product_id, quantity_change, stock_before, stock_after,
          movement_type, reason, order_id, created_by
        ) values (
          v_item.product_id, v_item.quantity, v_before, v_after,
          'devolucion', 'Devolución por cancelación del pedido ' || new.order_number,
          new.id, auth.uid()
        );
      end if;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_record_order_inventory_movement on public.orders;
create trigger trg_record_order_inventory_movement
  after update of status on public.orders
  for each row execute function public.record_order_inventory_movement();
