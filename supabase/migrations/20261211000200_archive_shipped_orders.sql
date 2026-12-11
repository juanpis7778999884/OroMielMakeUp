-- Archivo administrativo de pedidos despachados.
-- Los pedidos se conservan; archivar solo los oculta de la bandeja activa.

alter table public.orders
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references auth.users(id) on delete set null;

create index if not exists idx_orders_archived_at
  on public.orders(archived_at desc)
  where archived_at is not null;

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
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  select status, archived_at
    into v_status, v_archived_at
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Pedido no encontrado';
  end if;
  if v_status <> 'enviado' then
    raise exception 'Solo se pueden archivar pedidos que ya fueron enviados';
  end if;
  if v_archived_at is not null then
    raise exception 'Este pedido ya está archivado';
  end if;

  update public.orders
  set archived_at = now(),
      archived_by = auth.uid(),
      updated_at = now()
  where id = p_order_id;
end;
$$;

revoke all on function public.admin_archive_order(uuid) from public;
grant execute on function public.admin_archive_order(uuid) to authenticated;
