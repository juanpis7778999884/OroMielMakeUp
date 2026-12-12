-- Cierre diario de caja: conserva historial y permite declarar la base de efectivo de cada jornada.
create table if not exists public.pos_cash_closures (
  id uuid primary key default gen_random_uuid(),
  business_date date not null unique,
  closed_by_name text not null check (length(trim(closed_by_name)) between 2 and 100),
  opening_base numeric(12,2) not null default 0,
  physical_sales_total numeric(12,2) not null default 0,
  virtual_verified_total numeric(12,2) not null default 0,
  virtual_pending_total numeric(12,2) not null default 0,
  physical_cash_total numeric(12,2) not null default 0,
  physical_transfer_total numeric(12,2) not null default 0,
  physical_card_total numeric(12,2) not null default 0,
  expected_cash numeric(12,2) not null default 0,
  counted_cash numeric(12,2) not null default 0,
  cash_difference numeric(12,2) not null default 0,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_pos_cash_closures_business_date
  on public.pos_cash_closures(business_date desc);

alter table public.pos_cash_closures enable row level security;

drop policy if exists "Admins can read cash closures" on public.pos_cash_closures;
create policy "Admins can read cash closures" on public.pos_cash_closures
  for select using (public.admin_has_permission('manage_orders'));

create or replace function public.admin_close_cash_register(
  p_business_date date,
  p_closed_by_name text,
  p_opening_base numeric,
  p_counted_cash numeric,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_physical numeric(12,2) := 0;
  v_virtual_verified numeric(12,2) := 0;
  v_virtual_pending numeric(12,2) := 0;
  v_cash numeric(12,2) := 0;
  v_transfer numeric(12,2) := 0;
  v_card numeric(12,2) := 0;
  v_expected numeric(12,2) := 0;
  v_difference numeric(12,2) := 0;
  v_id uuid;
begin
  if not public.admin_has_permission('manage_orders') then
    raise exception 'No tienes permiso para realizar el cierre de caja';
  end if;
  if p_business_date is null or p_business_date > (now() at time zone 'America/Bogota')::date then
    raise exception 'La fecha del cierre no es válida';
  end if;
  if length(trim(coalesce(p_closed_by_name,''))) < 2 or length(trim(p_closed_by_name)) > 100 then
    raise exception 'Escribe el nombre de quien realiza el cierre (2 a 100 caracteres)';
  end if;
  if p_opening_base is null or p_opening_base < 0 or p_opening_base > 999999999999 then
    raise exception 'La base inicial no es válida';
  end if;
  if p_counted_cash is null or p_counted_cash < 0 or p_counted_cash > 999999999999 then
    raise exception 'El efectivo contado no es válido';
  end if;

  v_start := p_business_date::timestamp at time zone 'America/Bogota';
  v_end := (p_business_date + 1)::timestamp at time zone 'America/Bogota';

  select
    coalesce(sum(total),0),
    coalesce(sum(total) filter (where payment_method = 'efectivo'),0),
    coalesce(sum(total) filter (where payment_method = 'transferencia'),0),
    coalesce(sum(total) filter (where payment_method = 'datáfono'),0)
  into v_physical,v_cash,v_transfer,v_card
  from public.pos_sales
  where created_at >= v_start and created_at < v_end;

  select
    coalesce(sum(total) filter (where payment_status = 'verificado'),0),
    coalesce(sum(total) filter (where payment_status in ('pendiente','reportado')),0)
  into v_virtual_verified,v_virtual_pending
  from public.orders
  where created_at >= v_start and created_at < v_end
    and status <> 'cancelado';

  v_expected := p_opening_base + v_cash;
  v_difference := p_counted_cash - v_expected;

  insert into public.pos_cash_closures(
    business_date,closed_by_name,opening_base,physical_sales_total,virtual_verified_total,
    virtual_pending_total,physical_cash_total,physical_transfer_total,
    physical_card_total,expected_cash,counted_cash,cash_difference,notes,created_by
  ) values (
    p_business_date,trim(p_closed_by_name),p_opening_base,v_physical,v_virtual_verified,
    v_virtual_pending,v_cash,v_transfer,v_card,v_expected,p_counted_cash,
    v_difference,nullif(trim(coalesce(p_notes,'')),''),auth.uid()
  ) returning id into v_id;

  return jsonb_build_object(
    'id',v_id,'business_date',p_business_date,'opening_base',p_opening_base,
    'physical_sales_total',v_physical,'virtual_verified_total',v_virtual_verified,
    'virtual_pending_total',v_virtual_pending,'physical_cash_total',v_cash,
    'physical_transfer_total',v_transfer,'physical_card_total',v_card,
    'expected_cash',v_expected,'counted_cash',p_counted_cash,'cash_difference',v_difference
  );
exception when unique_violation then
  raise exception 'Ya existe un cierre registrado para esa fecha';
end;
$$;

revoke all on function public.admin_close_cash_register(date,text,numeric,numeric,text) from public;
grant execute on function public.admin_close_cash_register(date,text,numeric,numeric,text) to authenticated;
