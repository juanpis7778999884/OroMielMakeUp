-- Edición segura de pedidos, trazabilidad de comunicaciones y movimientos de caja.
-- Conserva el mismo order_number y aplica stock en una sola transacción.

create table if not exists public.order_edit_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_number text not null,
  changed_by uuid references auth.users(id) on delete set null,
  previous_items jsonb not null,
  new_items jsonb not null,
  previous_subtotal numeric(12,2) not null,
  new_subtotal numeric(12,2) not null,
  previous_total numeric(12,2) not null,
  new_total numeric(12,2) not null,
  created_at timestamptz not null default now()
);
alter table public.order_edit_history enable row level security;
drop policy if exists "Admins can read order edit history" on public.order_edit_history;
create policy "Admins can read order edit history" on public.order_edit_history
for select to authenticated using (public.admin_has_permission('manage_orders'));

create table if not exists public.order_notification_log (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_status text not null,
  phone text not null,
  message text not null,
  prepared_by uuid references auth.users(id) on delete set null,
  prepared_at timestamptz not null default now()
);
alter table public.order_notification_log enable row level security;
drop policy if exists "Admins can read order notification log" on public.order_notification_log;
create policy "Admins can read order notification log" on public.order_notification_log
for select to authenticated using (public.admin_has_permission('manage_orders'));
drop policy if exists "Admins can insert order notification log" on public.order_notification_log;
create policy "Admins can insert order notification log" on public.order_notification_log
for insert to authenticated with check (public.admin_has_permission('manage_orders') and prepared_by = auth.uid());

create table if not exists public.pos_cash_movements (
  id uuid primary key default gen_random_uuid(),
  business_date date not null,
  movement_type text not null check (movement_type in ('gasto','ingreso')),
  category text not null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  payment_method text not null default 'efectivo' check (payment_method in ('efectivo','transferencia')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_pos_cash_movements_date on public.pos_cash_movements(business_date, created_at desc);
alter table public.pos_cash_movements enable row level security;
drop policy if exists "Admins can read cash movements" on public.pos_cash_movements;
create policy "Admins can read cash movements" on public.pos_cash_movements
for select to authenticated using (public.admin_has_permission('manage_orders'));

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
  if v_order.status in ('enviado','entregado','cancelado') then
    raise exception 'Solo se pueden editar pedidos pendientes, confirmados o en proceso';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'product_id', product_id, 'product_name', product_name,
    'quantity', quantity, 'unit_price', unit_price, 'line_total', line_total
  ) order by product_name), '[]'::jsonb)
  into v_old from public.order_items where order_id = p_order_id;

  if exists (
    select 1
    from jsonb_array_elements(p_items) e
    where coalesce(e->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(e->>'quantity','') !~ '^[0-9]{1,3}$'
  ) then
    raise exception 'Hay productos o cantidades inválidas';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) e
    where (e->>'quantity')::integer < 1 or (e->>'quantity')::integer > 99
  ) then
    raise exception 'La cantidad debe estar entre 1 y 99';
  end if;

  if exists (
    select 1 from (
      select e->>'product_id' as product_id
      from jsonb_array_elements(p_items) e
      group by e->>'product_id' having count(*) > 1
    ) duplicates
  ) then raise exception 'No repitas productos; ajusta su cantidad en una sola línea'; end if;

  v_reserved := v_order.status in ('confirmado','preparando');

  -- Bloquea productos en orden estable para evitar carreras de inventario.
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

  -- Devuelve stock de productos retirados del pedido si ya estaba reservado.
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
revoke all on function public.admin_edit_order_items(uuid,jsonb) from public, anon;
grant execute on function public.admin_edit_order_items(uuid,jsonb) to authenticated;

create or replace function public.admin_add_cash_movement(
  p_business_date date, p_movement_type text, p_category text,
  p_description text, p_amount numeric, p_payment_method text default 'efectivo'
) returns uuid
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_id uuid;
begin
  if not public.admin_has_permission('manage_orders') then raise exception 'No autorizado'; end if;
  if p_business_date is null or p_business_date > (now() at time zone 'America/Bogota')::date then raise exception 'Fecha inválida'; end if;
  if p_movement_type not in ('gasto','ingreso') then raise exception 'Tipo de movimiento inválido'; end if;
  if p_payment_method not in ('efectivo','transferencia') then raise exception 'Medio de pago inválido'; end if;
  if length(trim(coalesce(p_category,''))) < 2 or length(trim(coalesce(p_description,''))) < 3 then raise exception 'Completa categoría y descripción'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 999999999 then raise exception 'Valor inválido'; end if;
  if exists(select 1 from public.pos_cash_closures where business_date=p_business_date) then raise exception 'La caja de esa fecha ya está cerrada'; end if;
  insert into public.pos_cash_movements(business_date,movement_type,category,description,amount,payment_method,created_by)
  values(p_business_date,p_movement_type,trim(p_category),trim(p_description),p_amount,p_payment_method,auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.admin_add_cash_movement(date,text,text,text,numeric,text) from public, anon;
grant execute on function public.admin_add_cash_movement(date,text,text,text,numeric,text) to authenticated;

alter table public.pos_cash_closures
  add column if not exists cash_expenses numeric(12,2) not null default 0,
  add column if not exists cash_income numeric(12,2) not null default 0;

create or replace function public.admin_close_cash_register(
  p_business_date date, p_closed_by_name text, p_opening_base numeric,
  p_counted_cash numeric, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_start timestamptz; v_end timestamptz;
  v_physical numeric(12,2):=0; v_virtual_verified numeric(12,2):=0; v_virtual_pending numeric(12,2):=0;
  v_cash numeric(12,2):=0; v_transfer numeric(12,2):=0; v_card numeric(12,2):=0;
  v_virtual_cash numeric(12,2):=0; v_expenses numeric(12,2):=0; v_income numeric(12,2):=0;
  v_expected numeric(12,2):=0; v_difference numeric(12,2):=0; v_id uuid;
begin
  if not public.admin_has_permission('manage_orders') then raise exception 'No tienes permiso para realizar el cierre de caja'; end if;
  if p_business_date is null or p_business_date > (now() at time zone 'America/Bogota')::date then raise exception 'Fecha inválida'; end if;
  if length(trim(coalesce(p_closed_by_name,''))) < 2 or length(trim(p_closed_by_name)) > 100 then raise exception 'Nombre inválido'; end if;
  if p_opening_base is null or p_opening_base < 0 or p_counted_cash is null or p_counted_cash < 0 then raise exception 'Base o efectivo contado inválido'; end if;
  v_start := p_business_date::timestamp at time zone 'America/Bogota';
  v_end := (p_business_date + 1)::timestamp at time zone 'America/Bogota';

  select coalesce(sum(total),0),
    coalesce(sum(total) filter(where payment_method='efectivo'),0),
    coalesce(sum(total) filter(where payment_method='transferencia'),0),
    coalesce(sum(total) filter(where payment_method='datáfono'),0)
  into v_physical,v_cash,v_transfer,v_card from public.pos_sales
  where created_at>=v_start and created_at<v_end;

  select coalesce(sum(total) filter(where payment_status='verificado'),0),
    coalesce(sum(total) filter(where payment_status in ('pendiente','reportado')),0),
    coalesce(sum(total) filter(where payment_status='verificado' and payment_method='efectivo'),0)
  into v_virtual_verified,v_virtual_pending,v_virtual_cash
  from public.orders where created_at>=v_start and created_at<v_end and status<>'cancelado';

  select coalesce(sum(amount) filter(where movement_type='gasto' and payment_method='efectivo'),0),
    coalesce(sum(amount) filter(where movement_type='ingreso' and payment_method='efectivo'),0)
  into v_expenses,v_income from public.pos_cash_movements where business_date=p_business_date;

  v_expected := p_opening_base + v_cash + v_virtual_cash + v_income - v_expenses;
  v_difference := p_counted_cash - v_expected;

  insert into public.pos_cash_closures(
    business_date,closed_by_name,opening_base,physical_sales_total,virtual_verified_total,
    virtual_pending_total,physical_cash_total,physical_transfer_total,physical_card_total,
    expected_cash,counted_cash,cash_difference,notes,created_by,cash_expenses,cash_income
  ) values (
    p_business_date,trim(p_closed_by_name),p_opening_base,v_physical,v_virtual_verified,
    v_virtual_pending,v_cash,v_transfer,v_card,v_expected,p_counted_cash,v_difference,
    nullif(trim(coalesce(p_notes,'')),''),auth.uid(),v_expenses,v_income
  ) returning id into v_id;

  return jsonb_build_object('id',v_id,'business_date',p_business_date,'opening_base',p_opening_base,
    'physical_sales_total',v_physical,'virtual_verified_total',v_virtual_verified,
    'virtual_pending_total',v_virtual_pending,'physical_cash_total',v_cash,
    'physical_transfer_total',v_transfer,'physical_card_total',v_card,
    'virtual_cash_total',v_virtual_cash,'cash_expenses',v_expenses,'cash_income',v_income,
    'expected_cash',v_expected,'counted_cash',p_counted_cash,'cash_difference',v_difference);
exception when unique_violation then raise exception 'Ya existe un cierre registrado para esa fecha';
end;
$$;
revoke all on function public.admin_close_cash_register(date,text,numeric,numeric,text) from public, anon;
grant execute on function public.admin_close_cash_register(date,text,numeric,numeric,text) to authenticated;

       or coalesce(e->>'quantity','') !~ '^[0-9]{1,3}

  if exists (
    select 1 from (
      select e->>'product_id' as product_id
      from jsonb_array_elements(p_items) e
      group by e->>'product_id' having count(*) > 1
    ) duplicates
  ) then raise exception 'No repitas productos; ajusta su cantidad en una sola línea'; end if;

  v_reserved := v_order.status in ('confirmado','preparando');

  -- Bloquea productos en orden estable para evitar carreras de inventario.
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

  -- Devuelve stock de productos retirados del pedido si ya estaba reservado.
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
revoke all on function public.admin_edit_order_items(uuid,jsonb) from public, anon;
grant execute on function public.admin_edit_order_items(uuid,jsonb) to authenticated;

create or replace function public.admin_add_cash_movement(
  p_business_date date, p_movement_type text, p_category text,
  p_description text, p_amount numeric, p_payment_method text default 'efectivo'
) returns uuid
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_id uuid;
begin
  if not public.admin_has_permission('manage_orders') then raise exception 'No autorizado'; end if;
  if p_business_date is null or p_business_date > (now() at time zone 'America/Bogota')::date then raise exception 'Fecha inválida'; end if;
  if p_movement_type not in ('gasto','ingreso') then raise exception 'Tipo de movimiento inválido'; end if;
  if p_payment_method not in ('efectivo','transferencia') then raise exception 'Medio de pago inválido'; end if;
  if length(trim(coalesce(p_category,''))) < 2 or length(trim(coalesce(p_description,''))) < 3 then raise exception 'Completa categoría y descripción'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 999999999 then raise exception 'Valor inválido'; end if;
  if exists(select 1 from public.pos_cash_closures where business_date=p_business_date) then raise exception 'La caja de esa fecha ya está cerrada'; end if;
  insert into public.pos_cash_movements(business_date,movement_type,category,description,amount,payment_method,created_by)
  values(p_business_date,p_movement_type,trim(p_category),trim(p_description),p_amount,p_payment_method,auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.admin_add_cash_movement(date,text,text,text,numeric,text) from public, anon;
grant execute on function public.admin_add_cash_movement(date,text,text,text,numeric,text) to authenticated;

alter table public.pos_cash_closures
  add column if not exists cash_expenses numeric(12,2) not null default 0,
  add column if not exists cash_income numeric(12,2) not null default 0;

create or replace function public.admin_close_cash_register(
  p_business_date date, p_closed_by_name text, p_opening_base numeric,
  p_counted_cash numeric, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_start timestamptz; v_end timestamptz;
  v_physical numeric(12,2):=0; v_virtual_verified numeric(12,2):=0; v_virtual_pending numeric(12,2):=0;
  v_cash numeric(12,2):=0; v_transfer numeric(12,2):=0; v_card numeric(12,2):=0;
  v_virtual_cash numeric(12,2):=0; v_expenses numeric(12,2):=0; v_income numeric(12,2):=0;
  v_expected numeric(12,2):=0; v_difference numeric(12,2):=0; v_id uuid;
begin
  if not public.admin_has_permission('manage_orders') then raise exception 'No tienes permiso para realizar el cierre de caja'; end if;
  if p_business_date is null or p_business_date > (now() at time zone 'America/Bogota')::date then raise exception 'Fecha inválida'; end if;
  if length(trim(coalesce(p_closed_by_name,''))) < 2 or length(trim(p_closed_by_name)) > 100 then raise exception 'Nombre inválido'; end if;
  if p_opening_base is null or p_opening_base < 0 or p_counted_cash is null or p_counted_cash < 0 then raise exception 'Base o efectivo contado inválido'; end if;
  v_start := p_business_date::timestamp at time zone 'America/Bogota';
  v_end := (p_business_date + 1)::timestamp at time zone 'America/Bogota';

  select coalesce(sum(total),0),
    coalesce(sum(total) filter(where payment_method='efectivo'),0),
    coalesce(sum(total) filter(where payment_method='transferencia'),0),
    coalesce(sum(total) filter(where payment_method='datáfono'),0)
  into v_physical,v_cash,v_transfer,v_card from public.pos_sales
  where created_at>=v_start and created_at<v_end;

  select coalesce(sum(total) filter(where payment_status='verificado'),0),
    coalesce(sum(total) filter(where payment_status in ('pendiente','reportado')),0),
    coalesce(sum(total) filter(where payment_status='verificado' and payment_method='efectivo'),0)
  into v_virtual_verified,v_virtual_pending,v_virtual_cash
  from public.orders where created_at>=v_start and created_at<v_end and status<>'cancelado';

  select coalesce(sum(amount) filter(where movement_type='gasto' and payment_method='efectivo'),0),
    coalesce(sum(amount) filter(where movement_type='ingreso' and payment_method='efectivo'),0)
  into v_expenses,v_income from public.pos_cash_movements where business_date=p_business_date;

  v_expected := p_opening_base + v_cash + v_virtual_cash + v_income - v_expenses;
  v_difference := p_counted_cash - v_expected;

  insert into public.pos_cash_closures(
    business_date,closed_by_name,opening_base,physical_sales_total,virtual_verified_total,
    virtual_pending_total,physical_cash_total,physical_transfer_total,physical_card_total,
    expected_cash,counted_cash,cash_difference,notes,created_by,cash_expenses,cash_income
  ) values (
    p_business_date,trim(p_closed_by_name),p_opening_base,v_physical,v_virtual_verified,
    v_virtual_pending,v_cash,v_transfer,v_card,v_expected,p_counted_cash,v_difference,
    nullif(trim(coalesce(p_notes,'')),''),auth.uid(),v_expenses,v_income
  ) returning id into v_id;

  return jsonb_build_object('id',v_id,'business_date',p_business_date,'opening_base',p_opening_base,
    'physical_sales_total',v_physical,'virtual_verified_total',v_virtual_verified,
    'virtual_pending_total',v_virtual_pending,'physical_cash_total',v_cash,
    'physical_transfer_total',v_transfer,'physical_card_total',v_card,
    'virtual_cash_total',v_virtual_cash,'cash_expenses',v_expenses,'cash_income',v_income,
    'expected_cash',v_expected,'counted_cash',p_counted_cash,'cash_difference',v_difference);
exception when unique_violation then raise exception 'Ya existe un cierre registrado para esa fecha';
end;
$$;
revoke all on function public.admin_close_cash_register(date,text,numeric,numeric,text) from public, anon;
grant execute on function public.admin_close_cash_register(date,text,numeric,numeric,text) to authenticated;

  ) then raise exception 'Hay productos o cantidades inválidas'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where (e->>'quantity')::integer < 1 or (e->>'quantity')::integer > 99
  ) then raise exception 'La cantidad debe estar entre 1 y 99'; end if;

  if exists (
    select 1 from (
      select e->>'product_id' as product_id
      from jsonb_array_elements(p_items) e
      group by e->>'product_id' having count(*) > 1
    ) duplicates
  ) then raise exception 'No repitas productos; ajusta su cantidad en una sola línea'; end if;

  v_reserved := v_order.status in ('confirmado','preparando');

  -- Bloquea productos en orden estable para evitar carreras de inventario.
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

  -- Devuelve stock de productos retirados del pedido si ya estaba reservado.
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

  update public.orders set subtotal=v_subtotal,total=v_new_total,updated_at=now()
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
revoke all on function public.admin_edit_order_items(uuid,jsonb) from public, anon;
grant execute on function public.admin_edit_order_items(uuid,jsonb) to authenticated;

create or replace function public.admin_add_cash_movement(
  p_business_date date, p_movement_type text, p_category text,
  p_description text, p_amount numeric, p_payment_method text default 'efectivo'
) returns uuid
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_id uuid;
begin
  if not public.admin_has_permission('manage_orders') then raise exception 'No autorizado'; end if;
  if p_business_date is null or p_business_date > (now() at time zone 'America/Bogota')::date then raise exception 'Fecha inválida'; end if;
  if p_movement_type not in ('gasto','ingreso') then raise exception 'Tipo de movimiento inválido'; end if;
  if p_payment_method not in ('efectivo','transferencia') then raise exception 'Medio de pago inválido'; end if;
  if length(trim(coalesce(p_category,''))) < 2 or length(trim(coalesce(p_description,''))) < 3 then raise exception 'Completa categoría y descripción'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 999999999 then raise exception 'Valor inválido'; end if;
  if exists(select 1 from public.pos_cash_closures where business_date=p_business_date) then raise exception 'La caja de esa fecha ya está cerrada'; end if;
  insert into public.pos_cash_movements(business_date,movement_type,category,description,amount,payment_method,created_by)
  values(p_business_date,p_movement_type,trim(p_category),trim(p_description),p_amount,p_payment_method,auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.admin_add_cash_movement(date,text,text,text,numeric,text) from public, anon;
grant execute on function public.admin_add_cash_movement(date,text,text,text,numeric,text) to authenticated;

alter table public.pos_cash_closures
  add column if not exists cash_expenses numeric(12,2) not null default 0,
  add column if not exists cash_income numeric(12,2) not null default 0;

create or replace function public.admin_close_cash_register(
  p_business_date date, p_closed_by_name text, p_opening_base numeric,
  p_counted_cash numeric, p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  v_start timestamptz; v_end timestamptz;
  v_physical numeric(12,2):=0; v_virtual_verified numeric(12,2):=0; v_virtual_pending numeric(12,2):=0;
  v_cash numeric(12,2):=0; v_transfer numeric(12,2):=0; v_card numeric(12,2):=0;
  v_virtual_cash numeric(12,2):=0; v_expenses numeric(12,2):=0; v_income numeric(12,2):=0;
  v_expected numeric(12,2):=0; v_difference numeric(12,2):=0; v_id uuid;
begin
  if not public.admin_has_permission('manage_orders') then raise exception 'No tienes permiso para realizar el cierre de caja'; end if;
  if p_business_date is null or p_business_date > (now() at time zone 'America/Bogota')::date then raise exception 'Fecha inválida'; end if;
  if length(trim(coalesce(p_closed_by_name,''))) < 2 or length(trim(p_closed_by_name)) > 100 then raise exception 'Nombre inválido'; end if;
  if p_opening_base is null or p_opening_base < 0 or p_counted_cash is null or p_counted_cash < 0 then raise exception 'Base o efectivo contado inválido'; end if;
  v_start := p_business_date::timestamp at time zone 'America/Bogota';
  v_end := (p_business_date + 1)::timestamp at time zone 'America/Bogota';

  select coalesce(sum(total),0),
    coalesce(sum(total) filter(where payment_method='efectivo'),0),
    coalesce(sum(total) filter(where payment_method='transferencia'),0),
    coalesce(sum(total) filter(where payment_method='datáfono'),0)
  into v_physical,v_cash,v_transfer,v_card from public.pos_sales
  where created_at>=v_start and created_at<v_end;

  select coalesce(sum(total) filter(where payment_status='verificado'),0),
    coalesce(sum(total) filter(where payment_status in ('pendiente','reportado')),0),
    coalesce(sum(total) filter(where payment_status='verificado' and payment_method='efectivo'),0)
  into v_virtual_verified,v_virtual_pending,v_virtual_cash
  from public.orders where created_at>=v_start and created_at<v_end and status<>'cancelado';

  select coalesce(sum(amount) filter(where movement_type='gasto' and payment_method='efectivo'),0),
    coalesce(sum(amount) filter(where movement_type='ingreso' and payment_method='efectivo'),0)
  into v_expenses,v_income from public.pos_cash_movements where business_date=p_business_date;

  v_expected := p_opening_base + v_cash + v_virtual_cash + v_income - v_expenses;
  v_difference := p_counted_cash - v_expected;

  insert into public.pos_cash_closures(
    business_date,closed_by_name,opening_base,physical_sales_total,virtual_verified_total,
    virtual_pending_total,physical_cash_total,physical_transfer_total,physical_card_total,
    expected_cash,counted_cash,cash_difference,notes,created_by,cash_expenses,cash_income
  ) values (
    p_business_date,trim(p_closed_by_name),p_opening_base,v_physical,v_virtual_verified,
    v_virtual_pending,v_cash,v_transfer,v_card,v_expected,p_counted_cash,v_difference,
    nullif(trim(coalesce(p_notes,'')),''),auth.uid(),v_expenses,v_income
  ) returning id into v_id;

  return jsonb_build_object('id',v_id,'business_date',p_business_date,'opening_base',p_opening_base,
    'physical_sales_total',v_physical,'virtual_verified_total',v_virtual_verified,
    'virtual_pending_total',v_virtual_pending,'physical_cash_total',v_cash,
    'physical_transfer_total',v_transfer,'physical_card_total',v_card,
    'virtual_cash_total',v_virtual_cash,'cash_expenses',v_expenses,'cash_income',v_income,
    'expected_cash',v_expected,'counted_cash',p_counted_cash,'cash_difference',v_difference);
exception when unique_violation then raise exception 'Ya existe un cierre registrado para esa fecha';
end;
$$;
revoke all on function public.admin_close_cash_register(date,text,numeric,numeric,text) from public, anon;
grant execute on function public.admin_close_cash_register(date,text,numeric,numeric,text) to authenticated;
