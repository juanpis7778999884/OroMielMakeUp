-- Fase 1: gestión administrativa de pedidos.
-- Migración incremental: conserva orders/order_items y sus registros existentes.

alter table public.orders
  add column if not exists payment_method text,
  add column if not exists payment_status text not null default 'pendiente',
  add column if not exists cancellation_reason text,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid references auth.users(id) on delete set null,
  add column if not exists confirmed_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists shipping_quoted_at timestamptz,
  add column if not exists shipping_quoted_by uuid references auth.users(id) on delete set null;

alter table public.orders
  drop constraint if exists orders_payment_method_check,
  add constraint orders_payment_method_check
    check (payment_method is null or payment_method in ('efectivo', 'transferencia')),
  drop constraint if exists orders_payment_status_check,
  add constraint orders_payment_status_check
    check (payment_status in ('pendiente', 'reportado', 'verificado', 'rechazado'));

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  previous_status text,
  new_status text not null,
  reason text,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

create index if not exists idx_order_status_history_order_date
  on public.order_status_history(order_id, changed_at desc);

alter table public.order_status_history enable row level security;

drop policy if exists "Admins can read order status history" on public.order_status_history;
create policy "Admins can read order status history"
  on public.order_status_history for select
  using (public.is_admin());

create or replace function public.record_order_status_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history(order_id, previous_status, new_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  elsif old.status is distinct from new.status then
    insert into public.order_status_history(
      order_id, previous_status, new_status, reason, changed_by
    )
    values (
      new.id, old.status, new.status, new.cancellation_reason, auth.uid()
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_record_order_status_history on public.orders;
create trigger trg_record_order_status_history
  after insert or update of status on public.orders
  for each row execute function public.record_order_status_history();

-- Reemplaza la función anterior para exigir motivo al cancelar y conservar
-- la misma lógica transaccional de descuento/devolución de existencias.
drop function if exists public.admin_update_order_status(uuid, text);

create or replace function public.admin_update_order_status(
  p_order_id uuid,
  p_status text,
  p_cancellation_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_status text;
  v_item record;
  v_reason text;
  v_shipping_cost numeric(12,2);
  v_payment_method text;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  if p_status not in ('nuevo','confirmado','preparando','enviado','entregado','cancelado') then
    raise exception 'Estado inválido';
  end if;

  select status, shipping_cost, payment_method
    into v_old_status, v_shipping_cost, v_payment_method
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido no encontrado';
  end if;

  if v_old_status in ('entregado', 'cancelado') then
    raise exception 'Este pedido ya está cerrado';
  end if;

  if p_status = 'cancelado' then
    v_reason := nullif(trim(coalesce(p_cancellation_reason, '')), '');
    if v_reason is null then
      raise exception 'Selecciona un motivo de cancelación';
    end if;
    if v_reason not in (
      'Cliente desistió',
      'Cliente no respondió',
      'Datos incorrectos',
      'Producto agotado',
      'Cliente no recibió el pedido',
      'Otro'
    ) then
      raise exception 'Motivo de cancelación inválido';
    end if;
  else
    v_reason := null;
  end if;

  if v_old_status = 'nuevo' and p_status = 'confirmado' then
    if v_shipping_cost is null then
      raise exception 'Primero registra el costo de envío (usa 0 si es gratuito)';
    end if;
    if v_payment_method is null then
      raise exception 'Primero selecciona el método de pago';
    end if;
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
    for v_item in
      select product_id, quantity
      from public.order_items
      where order_id = p_order_id and product_id is not null
    loop
      update public.products
      set stock = stock - v_item.quantity
      where id = v_item.product_id and stock >= v_item.quantity;

      if not found then
        raise exception 'Stock insuficiente para confirmar el pedido';
      end if;
    end loop;
  elsif v_old_status in ('confirmado','preparando','enviado') and p_status = 'cancelado' then
    for v_item in
      select product_id, quantity
      from public.order_items
      where order_id = p_order_id and product_id is not null
    loop
      update public.products
      set stock = stock + v_item.quantity
      where id = v_item.product_id;
    end loop;
  end if;

  update public.orders
  set status = p_status,
      cancellation_reason = case when p_status = 'cancelado' then v_reason else null end,
      cancelled_at = case when p_status = 'cancelado' then now() else null end,
      cancelled_by = case when p_status = 'cancelado' then auth.uid() else null end,
      confirmed_at = case when p_status = 'confirmado' then now() else confirmed_at end,
      delivered_at = case when p_status = 'entregado' then now() else delivered_at end,
      updated_at = now()
  where id = p_order_id;
end;
$$;

revoke all on function public.admin_update_order_status(uuid, text, text) from public;
grant execute on function public.admin_update_order_status(uuid, text, text) to authenticated;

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
  v_status text;
  v_subtotal numeric(12,2);
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;
  if p_shipping_cost is null or p_shipping_cost < 0 or p_shipping_cost > 10000000 then
    raise exception 'El costo de envío no es válido';
  end if;

  select status, subtotal into v_status, v_subtotal
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido no encontrado';
  end if;
  if v_status in ('enviado','entregado','cancelado') then
    raise exception 'No se puede modificar el envío de un pedido cerrado o despachado';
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

revoke all on function public.admin_update_order_shipping(uuid, numeric) from public;
grant execute on function public.admin_update_order_shipping(uuid, numeric) to authenticated;

create or replace function public.admin_update_order_payment(
  p_order_id uuid,
  p_payment_method text,
  p_payment_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;
  if p_payment_method not in ('efectivo','transferencia') then
    raise exception 'Método de pago inválido';
  end if;
  if p_payment_status not in ('pendiente','reportado','verificado','rechazado') then
    raise exception 'Estado de pago inválido';
  end if;

  update public.orders
  set payment_method = p_payment_method,
      payment_status = p_payment_status,
      updated_at = now()
  where id = p_order_id
    and status <> 'cancelado';

  if not found then
    raise exception 'Pedido no encontrado o cancelado';
  end if;
end;
$$;

revoke all on function public.admin_update_order_payment(uuid, text, text) from public;
grant execute on function public.admin_update_order_payment(uuid, text, text) to authenticated;
