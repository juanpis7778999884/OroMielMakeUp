-- Recuperación de pedidos archivados y estados de pago simplificados.
-- Desarchivar solo quita la marca de archivo; no cambia estado, pago, total ni inventario.

update public.orders
set payment_status = case
  when payment_status = 'reportado' then 'pendiente'
  when payment_status = 'rechazado' then 'cancelado'
  else payment_status
end
where payment_status in ('reportado', 'rechazado');

alter table public.orders
  drop constraint if exists orders_payment_status_check;

alter table public.orders
  add constraint orders_payment_status_check
  check (payment_status in ('pendiente', 'cancelado', 'verificado'));

create or replace function public.admin_unarchive_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  update public.orders
  set archived_at = null,
      archived_by = null,
      updated_at = now()
  where id = p_order_id
    and archived_at is not null
    and status = 'enviado';

  if not found then
    raise exception 'No se encontró un pedido archivado enviado';
  end if;
end;
$$;

revoke all on function public.admin_unarchive_order(uuid) from public;
grant execute on function public.admin_unarchive_order(uuid) to authenticated;
