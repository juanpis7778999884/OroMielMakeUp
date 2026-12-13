-- Habilita la corrección y el archivado de pedidos entregados, sin reabrir su estado.
-- Los pedidos cancelados y los pedidos archivados siguen protegidos.

-- Permite editar pedidos enviados que hayan sido desarchivados.
-- Los pedidos entregados/cancelados y los que sigan archivados permanecen bloqueados.

create or replace function public.admin_edit_order_items(p_order_id uuid, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_product public.products%rowtype;
  v_old jsonb;
  v_new jsonb := '[]'::jsonb;
  v_subtotal numeric(12,2) := 0;
  v_old_total numeric(12,2);
  v_new_total numeric(12,2);
  v_delta integer;
  v_stock_before integer;
  v_stock_after integer;
  v_reserved boolean;
begin
  if not public.admin_has_permission('manage_orders') then
    raise exception 'No tienes permiso para editar pedidos';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'El pedido debe contener entre 1 y 30 productos';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pedido no encontrado'; end if;
  if v_order.status = 'cancelado'
     or (v_order.status in ('enviado','entregado') and v_order.archived_at is not null) then
    raise exception 'Este pedido no se puede editar';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'product_id', product_id, 'product_name', product_name,
    'quantity', quantity, 'unit_price', unit_price, 'line_total', line_total
  ) order by product_name), '[]'::jsonb)
  into v_old from public.order_items where order_id = p_order_id;

  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where coalesce(e->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(e->>'quantity','') !~ '^[0-9]{1,3}$'
  ) then raise exception 'Hay productos o cantidades inválidas'; end if;

  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where (e->>'quantity')::integer < 1 or (e->>'quantity')::integer > 99
  ) then raise exception 'La cantidad debe estar entre 1 y 99'; end if;

  if exists (
    select 1 from (
      select e->>'product_id' as product_id from jsonb_array_elements(p_items) e
      group by e->>'product_id' having count(*) > 1
    ) duplicates
  ) then raise exception 'No repitas productos; ajusta su cantidad en una sola línea'; end if;

  -- El inventario ya está reservado para pedidos confirmados, en preparación y enviados.
  v_reserved := v_order.status in ('confirmado','preparando','enviado','entregado');

  for v_item in
    select (e->>'product_id')::uuid product_id, (e->>'quantity')::integer quantity
    from jsonb_array_elements(p_items) e order by (e->>'product_id')::uuid
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    if not found then raise exception 'Uno de los productos ya no existe'; end if;
    if v_product.status = 'agotado' and not exists (
      select 1 from public.order_items oi where oi.order_id = p_order_id and oi.product_id = v_product.id
    ) then raise exception 'El producto % está agotado', v_product.name; end if;
    if not v_reserved and v_product.stock < v_item.quantity then
      raise exception 'Stock insuficiente para % (disponibles: %)', v_product.name, v_product.stock;
    end if;

    if v_reserved then
      v_stock_before := v_product.stock;
      select coalesce(sum(quantity),0)::integer into v_delta
      from public.order_items where order_id = p_order_id and product_id = v_product.id;
      v_delta := v_item.quantity - v_delta;
      if v_delta > 0 then
        update public.products set stock = stock - v_delta,
          status = case when stock - v_delta = 0 then 'agotado'::public.product_status else status end,
          updated_at = now()
        where id = v_product.id and stock >= v_delta;
        if not found then raise exception 'Stock insuficiente para %', v_product.name; end if;
        insert into public.inventory_movements(product_id,quantity_change,stock_before,stock_after,movement_type,reason,order_id,created_by)
        values(v_product.id,-v_delta,v_stock_before,v_stock_before-v_delta,'ajuste','Ajuste por edición del pedido '||v_order.order_number,p_order_id,auth.uid());
      elsif v_delta < 0 then
        update public.products set stock = stock + abs(v_delta),
          status = case when status = 'agotado' then 'activo'::public.product_status else status end,
          updated_at = now() where id = v_product.id;
        insert into public.inventory_movements(product_id,quantity_change,stock_before,stock_after,movement_type,reason,order_id,created_by)
        values(v_product.id,abs(v_delta),v_stock_before,v_stock_before+abs(v_delta),'ajuste','Devolución por edición del pedido '||v_order.order_number,p_order_id,auth.uid());
      end if;
    end if;

    v_subtotal := v_subtotal + v_product.price * v_item.quantity;
    v_new := v_new || jsonb_build_array(jsonb_build_object(
      'product_id',v_product.id,'product_name',v_product.name,
      'quantity',v_item.quantity,'unit_price',v_product.price,
      'line_total',v_product.price * v_item.quantity
    ));
  end loop;

  if v_reserved then
    for v_item in
      select oi.product_id, sum(oi.quantity)::integer quantity
      from public.order_items oi
      where oi.order_id = p_order_id and oi.product_id is not null
        and not exists (select 1 from jsonb_array_elements(p_items) e where (e->>'product_id')::uuid = oi.product_id)
      group by oi.product_id order by oi.product_id
    loop
      select stock into v_stock_before from public.products where id=v_item.product_id for update;
      update public.products set stock = stock + v_item.quantity,
        status = case when status = 'agotado' then 'activo'::public.product_status else status end,
        updated_at = now() where id = v_item.product_id returning stock into v_stock_after;
      insert into public.inventory_movements(product_id,quantity_change,stock_before,stock_after,movement_type,reason,order_id,created_by)
      values(v_item.product_id,v_item.quantity,v_stock_before,v_stock_after,'ajuste','Devolución por retiro del pedido '||v_order.order_number,p_order_id,auth.uid());
    end loop;
  end if;

  v_old_total := v_order.total;
  v_new_total := v_subtotal + coalesce(v_order.shipping_cost,0);
  delete from public.order_items where order_id = p_order_id;
  insert into public.order_items(order_id,product_id,product_name,quantity,unit_price,line_total)
  select p_order_id, (e->>'product_id')::uuid, e->>'product_name',
         (e->>'quantity')::integer, (e->>'unit_price')::numeric, (e->>'line_total')::numeric
  from jsonb_array_elements(v_new) e;

  update public.orders set subtotal=v_subtotal,total=v_new_total,
    payment_status = case when payment_status = 'verificado' and v_new_total is distinct from v_old_total then 'pendiente' else payment_status end,
    updated_at=now()
  where id=p_order_id;

  insert into public.order_edit_history(
    order_id,order_number,changed_by,previous_items,new_items,
    previous_subtotal,new_subtotal,previous_total,new_total
  ) values (
    p_order_id,v_order.order_number,auth.uid(),v_old,v_new,
    v_order.subtotal,v_subtotal,v_old_total,v_new_total
  );

  return jsonb_build_object(
    'order_number',v_order.order_number,'subtotal',v_subtotal,
    'shipping_cost',v_order.shipping_cost,'total',v_new_total,
    'previous_total',v_old_total,'difference',v_new_total-v_old_total
  );
end;
$$;

create or replace function public.admin_update_order_shipping(
  p_order_id uuid,
  p_shipping_cost numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if p_shipping_cost is null or p_shipping_cost < 0 or p_shipping_cost > 10000000 then
    raise exception 'El costo de envío no es válido';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pedido no encontrado'; end if;
  if v_order.status = 'cancelado'
     or (v_order.status in ('enviado','entregado') and v_order.archived_at is not null) then
    raise exception 'No se puede modificar el envío de este pedido';
  end if;

  update public.orders
  set shipping_cost = p_shipping_cost,
      total = subtotal + p_shipping_cost,
      shipping_quoted_at = now(),
      shipping_quoted_by = auth.uid(),
      updated_at = now()
  where id = p_order_id;
end;
$$;



-- Los pedidos entregados también pueden corregirse mientras estén desarchivados.
-- Al editar sus productos, el inventario se trata como reservado (ya fue descontado).

create or replace function public.admin_archive_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_archived_at timestamptz;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select status, archived_at into v_status, v_archived_at
  from public.orders where id = p_order_id for update;
  if not found then raise exception 'Pedido no encontrado'; end if;
  if v_status not in ('enviado','entregado') then
    raise exception 'Solo se pueden archivar pedidos enviados o entregados';
  end if;
  if v_archived_at is not null then raise exception 'Este pedido ya está archivado'; end if;
  update public.orders set archived_at=now(), archived_by=auth.uid(), updated_at=now()
  where id=p_order_id;
end;
$$;
revoke all on function public.admin_archive_order(uuid) from public, anon;
grant execute on function public.admin_archive_order(uuid) to authenticated;

create or replace function public.admin_unarchive_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  update public.orders set archived_at=null, archived_by=null, updated_at=now()
  where id=p_order_id and archived_at is not null and status in ('enviado','entregado');
  if not found then raise exception 'No se encontró un pedido archivado enviado o entregado'; end if;
end;
$$;
revoke all on function public.admin_unarchive_order(uuid) from public, anon;
grant execute on function public.admin_unarchive_order(uuid) to authenticated;
