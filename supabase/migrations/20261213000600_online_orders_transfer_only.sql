-- Los registros de public.orders corresponden a pedidos de la tienda en línea.
-- Las ventas físicas se guardan por separado en public.pos_sales y conservan
-- sus métodos efectivo, transferencia y datáfono.
--
-- Los pedidos anteriores con efectivo se conservan sin reescribir su historial.
-- A partir de esta migración, los pedidos nuevos quedan en transferencia y
-- no se permite cambiar un pedido en línea a efectivo.

create or replace function public.enforce_online_order_transfer_payment()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.payment_method is null then
      new.payment_method := 'transferencia';
    elsif new.payment_method <> 'transferencia' then
      raise exception 'Los pedidos en línea solo admiten pago por transferencia';
    end if;
  elsif new.payment_method is distinct from old.payment_method
        and new.payment_method is distinct from 'transferencia' then
    raise exception 'Los pedidos en línea solo admiten pago por transferencia';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_online_order_transfer_payment on public.orders;
create trigger trg_enforce_online_order_transfer_payment
before insert or update of payment_method on public.orders
for each row
execute function public.enforce_online_order_transfer_payment();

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

  if p_payment_method is distinct from 'transferencia' then
    raise exception 'Los pedidos en línea solo admiten pago por transferencia';
  end if;

  if p_payment_status not in ('pendiente','cancelado','verificado') then
    raise exception 'Estado de pago inválido';
  end if;

  update public.orders
  set payment_method = 'transferencia',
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

