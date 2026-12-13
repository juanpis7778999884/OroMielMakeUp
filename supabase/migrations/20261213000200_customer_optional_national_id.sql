-- Cédula opcional de uso interno para identificación y fidelización de clientes.
-- No se copia a los mensajes de WhatsApp ni se expone en la tienda pública.
alter table public.customers add column if not exists national_id text;

create unique index if not exists idx_customers_national_id_unique
  on public.customers (national_id)
  where national_id is not null and national_id <> '';

create or replace function public.create_customer_order_with_document(
  p_customer_name text,
  p_customer_phone text,
  p_customer_document text,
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
  v_document text;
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

  v_document := nullif(regexp_replace(coalesce(p_customer_document,''), '[^0-9]', '', 'g'), '');
  if v_document is not null and (length(v_document) < 5 or length(v_document) > 15) then
    raise exception 'La cédula debe contener entre 5 y 15 dígitos';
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

  if v_document is not null then
    update public.customers
    set national_id = v_document, updated_at = now()
    where id = (select customer_id from public.orders where id = v_order_id);
  end if;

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


revoke all on function public.create_customer_order_with_document(text,text,text,text,text,text,text,text,text,text,jsonb) from public;
grant execute on function public.create_customer_order_with_document(text,text,text,text,text,text,text,text,text,text,jsonb) to anon, authenticated;

drop function if exists public.create_customer_order(text,text,text,text,text,text,text,text,text,jsonb);
