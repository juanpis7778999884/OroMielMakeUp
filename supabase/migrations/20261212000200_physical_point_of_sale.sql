-- Punto de venta físico: ventas separadas, catálogo e inventario compartidos.
create table if not exists public.pos_sales (
  id uuid primary key default gen_random_uuid(),
  sale_number text not null unique,
  customer_name text,
  payment_method text not null check (payment_method in ('efectivo','transferencia','datáfono')),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  total numeric(12,2) not null check (total >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.pos_sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.pos_sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0)
);

create index if not exists idx_pos_sales_created_at on public.pos_sales(created_at desc);
create index if not exists idx_pos_sale_items_sale on public.pos_sale_items(sale_id);
create index if not exists idx_pos_sale_items_product on public.pos_sale_items(product_id);

alter table public.pos_sales enable row level security;
alter table public.pos_sale_items enable row level security;

drop policy if exists "Admins can read physical sales" on public.pos_sales;
create policy "Admins can read physical sales" on public.pos_sales
  for select using (public.admin_has_permission('manage_orders'));

drop policy if exists "Admins can read physical sale items" on public.pos_sale_items;
create policy "Admins can read physical sale items" on public.pos_sale_items
  for select using (
    exists (
      select 1 from public.pos_sales s
      where s.id = pos_sale_items.sale_id
        and public.admin_has_permission('manage_orders')
    )
  );

alter table public.inventory_movements
  add column if not exists pos_sale_id uuid references public.pos_sales(id) on delete set null;
create index if not exists idx_inventory_movements_pos_sale
  on public.inventory_movements(pos_sale_id) where pos_sale_id is not null;

create or replace function public.admin_create_pos_product(
  p_name text, p_slug text, p_price numeric, p_stock integer,
  p_category_id uuid default null, p_description text default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_base_slug text;
  v_slug text;
  v_suffix integer := 0;
begin
  if not public.admin_has_permission('manage_catalog')
     or not public.admin_has_permission('manage_inventory') then
    raise exception 'No tienes permiso para crear productos desde el punto de venta';
  end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(trim(p_name)) > 120 then
    raise exception 'El nombre debe tener entre 2 y 120 caracteres';
  end if;
  if p_price is null or p_price < 0 or p_price > 999999999 then
    raise exception 'El precio no es válido';
  end if;
  if p_stock is null or p_stock < 0 or p_stock > 100000 then
    raise exception 'La existencia inicial no es válida';
  end if;
  if p_category_id is not null and not exists (
    select 1 from public.categories where id = p_category_id and is_active = true
  ) then
    raise exception 'La categoría seleccionada no existe o está inactiva';
  end if;

  v_base_slug := trim(both '-' from regexp_replace(lower(coalesce(nullif(trim(p_slug),''), p_name)), '[^a-z0-9]+', '-', 'g'));
  if v_base_slug = '' then v_base_slug := 'producto'; end if;
  v_slug := v_base_slug;
  while exists (select 1 from public.products where slug = v_slug) loop
    v_suffix := v_suffix + 1;
    v_slug := v_base_slug || '-' || v_suffix;
  end loop;

  insert into public.products(name,slug,description,price,stock,category_id,status,is_featured,is_bestseller)
  values (
    trim(p_name), v_slug, nullif(trim(coalesce(p_description,'')), ''),
    p_price, p_stock, p_category_id,
    case when p_stock = 0 then 'agotado'::product_status else 'activo'::product_status end,
    false, false
  ) returning * into v_product;

  if p_stock > 0 then
    insert into public.inventory_movements(
      product_id,quantity_change,stock_before,stock_after,movement_type,reason,created_by
    ) values (
      v_product.id,p_stock,0,p_stock,'entrada',
      'Existencia inicial registrada desde el punto de venta',auth.uid()
    );
  end if;

  return jsonb_build_object(
    'id',v_product.id,'name',v_product.name,'slug',v_product.slug,
    'price',v_product.price,'stock',v_product.stock,
    'category_id',v_product.category_id,'status',v_product.status
  );
end;
$$;
revoke all on function public.admin_create_pos_product(text,text,numeric,integer,uuid,text) from public;
grant execute on function public.admin_create_pos_product(text,text,numeric,integer,uuid,text) to authenticated;

create or replace function public.admin_create_pos_sale(
  p_customer_name text, p_payment_method text, p_items jsonb
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_sale_id uuid := gen_random_uuid();
  v_sale_number text;
  v_item record;
  v_product public.products%rowtype;
  v_subtotal numeric(12,2) := 0;
  v_before integer;
  v_after integer;
begin
  if not public.admin_has_permission('manage_orders') then
    raise exception 'No tienes permiso para registrar ventas físicas';
  end if;
  if p_payment_method is null or p_payment_method not in ('efectivo','transferencia','datáfono') then
    raise exception 'Método de pago inválido';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'La lista de productos no es válida';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'La venta debe contener entre 1 y 50 productos';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where coalesce(e->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(e->>'quantity','') !~ '^[0-9]{1,5}
  ) then
    raise exception 'Hay productos o cantidades inválidas en la venta';
  end if;

  for v_item in
    select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by (e->>'product_id')::uuid order by (e->>'product_id')::uuid
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    if not found then raise exception 'Uno de los productos ya no existe'; end if;
    if v_product.stock < v_item.quantity or v_product.status = 'agotado' then
      raise exception 'Existencias insuficientes para: % (disponibles: %)',v_product.name,v_product.stock;
    end if;
    v_subtotal := v_subtotal + (v_product.price * v_item.quantity);
  end loop;

  v_sale_number := 'PF-' || to_char(now() at time zone 'America/Bogota','YYMMDD') ||
    '-' || upper(substr(replace(v_sale_id::text,'-',''),1,6));

  insert into public.pos_sales(id,sale_number,customer_name,payment_method,subtotal,total,created_by)
  values (v_sale_id,v_sale_number,nullif(trim(coalesce(p_customer_name,'')),''),p_payment_method,v_subtotal,v_subtotal,auth.uid());

  for v_item in
    select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by (e->>'product_id')::uuid order by (e->>'product_id')::uuid
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    v_before := v_product.stock;
    v_after := v_before - v_item.quantity;

    insert into public.pos_sale_items(sale_id,product_id,product_name,quantity,unit_price,line_total)
    values (v_sale_id,v_product.id,v_product.name,v_item.quantity,v_product.price,v_product.price * v_item.quantity);

    update public.products
    set stock = v_after,
        status = case when v_after = 0 then 'agotado'::product_status
                      when status = 'agotado' then 'activo'::product_status else status end,
        updated_at = now()
    where id = v_product.id;

    insert into public.inventory_movements(
      product_id,quantity_change,stock_before,stock_after,movement_type,reason,pos_sale_id,created_by
    ) values (
      v_product.id,-v_item.quantity,v_before,v_after,'venta',
      'Venta física ' || v_sale_number,v_sale_id,auth.uid()
    );
  end loop;

  return jsonb_build_object('id',v_sale_id,'sale_number',v_sale_number,'subtotal',v_subtotal,'total',v_subtotal);
end;
$$;
revoke all on function public.admin_create_pos_sale(text,text,jsonb) from public;
grant execute on function public.admin_create_pos_sale(text,text,jsonb) to authenticated;

       or case when coalesce(e->>'quantity','') ~ '^[0-9]{1,5}
  ) then
    raise exception 'Hay productos o cantidades inválidas en la venta';
  end if;

  for v_item in
    select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by (e->>'product_id')::uuid order by (e->>'product_id')::uuid
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    if not found then raise exception 'Uno de los productos ya no existe'; end if;
    if v_product.stock < v_item.quantity or v_product.status = 'agotado' then
      raise exception 'Existencias insuficientes para: % (disponibles: %)',v_product.name,v_product.stock;
    end if;
    v_subtotal := v_subtotal + (v_product.price * v_item.quantity);
  end loop;

  v_sale_number := 'PF-' || to_char(now() at time zone 'America/Bogota','YYMMDD') ||
    '-' || upper(substr(replace(v_sale_id::text,'-',''),1,6));

  insert into public.pos_sales(id,sale_number,customer_name,payment_method,subtotal,total,created_by)
  values (v_sale_id,v_sale_number,nullif(trim(coalesce(p_customer_name,'')),''),p_payment_method,v_subtotal,v_subtotal,auth.uid());

  for v_item in
    select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by (e->>'product_id')::uuid order by (e->>'product_id')::uuid
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    v_before := v_product.stock;
    v_after := v_before - v_item.quantity;

    insert into public.pos_sale_items(sale_id,product_id,product_name,quantity,unit_price,line_total)
    values (v_sale_id,v_product.id,v_product.name,v_item.quantity,v_product.price,v_product.price * v_item.quantity);

    update public.products
    set stock = v_after,
        status = case when v_after = 0 then 'agotado'::product_status
                      when status = 'agotado' then 'activo'::product_status else status end,
        updated_at = now()
    where id = v_product.id;

    insert into public.inventory_movements(
      product_id,quantity_change,stock_before,stock_after,movement_type,reason,pos_sale_id,created_by
    ) values (
      v_product.id,-v_item.quantity,v_before,v_after,'venta',
      'Venta física ' || v_sale_number,v_sale_id,auth.uid()
    );
  end loop;

  return jsonb_build_object('id',v_sale_id,'sale_number',v_sale_number,'subtotal',v_subtotal,'total',v_subtotal);
end;
$$;
revoke all on function public.admin_create_pos_sale(text,text,jsonb) from public;
grant execute on function public.admin_create_pos_sale(text,text,jsonb) to authenticated;

          then (e->>'quantity')::integer < 1 or (e->>'quantity')::integer > 10000
          else false end
  ) then
    raise exception 'Hay productos o cantidades inválidas en la venta';
  end if;

  for v_item in
    select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by (e->>'product_id')::uuid order by (e->>'product_id')::uuid
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    if not found then raise exception 'Uno de los productos ya no existe'; end if;
    if v_product.stock < v_item.quantity or v_product.status = 'agotado' then
      raise exception 'Existencias insuficientes para: % (disponibles: %)',v_product.name,v_product.stock;
    end if;
    v_subtotal := v_subtotal + (v_product.price * v_item.quantity);
  end loop;

  v_sale_number := 'PF-' || to_char(now() at time zone 'America/Bogota','YYMMDD') ||
    '-' || upper(substr(replace(v_sale_id::text,'-',''),1,6));

  insert into public.pos_sales(id,sale_number,customer_name,payment_method,subtotal,total,created_by)
  values (v_sale_id,v_sale_number,nullif(trim(coalesce(p_customer_name,'')),''),p_payment_method,v_subtotal,v_subtotal,auth.uid());

  for v_item in
    select (e->>'product_id')::uuid as product_id, sum((e->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by (e->>'product_id')::uuid order by (e->>'product_id')::uuid
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    v_before := v_product.stock;
    v_after := v_before - v_item.quantity;

    insert into public.pos_sale_items(sale_id,product_id,product_name,quantity,unit_price,line_total)
    values (v_sale_id,v_product.id,v_product.name,v_item.quantity,v_product.price,v_product.price * v_item.quantity);

    update public.products
    set stock = v_after,
        status = case when v_after = 0 then 'agotado'::product_status
                      when status = 'agotado' then 'activo'::product_status else status end,
        updated_at = now()
    where id = v_product.id;

    insert into public.inventory_movements(
      product_id,quantity_change,stock_before,stock_after,movement_type,reason,pos_sale_id,created_by
    ) values (
      v_product.id,-v_item.quantity,v_before,v_after,'venta',
      'Venta física ' || v_sale_number,v_sale_id,auth.uid()
    );
  end loop;

  return jsonb_build_object('id',v_sale_id,'sale_number',v_sale_number,'subtotal',v_subtotal,'total',v_subtotal);
end;
$$;
revoke all on function public.admin_create_pos_sale(text,text,jsonb) from public;
grant execute on function public.admin_create_pos_sale(text,text,jsonb) to authenticated;
