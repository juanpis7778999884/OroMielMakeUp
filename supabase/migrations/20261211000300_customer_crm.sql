-- Fase 5: CRM de clientes OroMiel MakeUp.
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  phone_normalized text not null unique,
  email text,
  department text,
  city text,
  neighborhood text,
  address text,
  notes text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_order_at timestamptz,
  total_orders integer not null default 0,
  total_spent numeric(14,2) not null default 0
);

alter table public.orders add column if not exists customer_id uuid references public.customers(id) on delete set null;
create index if not exists idx_customers_name on public.customers using gin (to_tsvector('simple', full_name));
create index if not exists idx_customers_last_order on public.customers(last_order_at desc nulls last);
create index if not exists idx_orders_customer_id on public.orders(customer_id);

alter table public.customers enable row level security;
drop policy if exists "Admins can manage customers" on public.customers;
create policy "Admins can manage customers" on public.customers
  for all using (public.is_admin()) with check (public.is_admin());

-- Normaliza teléfonos para evitar duplicados por espacios, prefijos o signos.
create or replace function public.normalize_customer_phone(p_phone text)
returns text language sql immutable
as $$ select regexp_replace(coalesce(p_phone,''), '[^0-9]', '', 'g') $$;

-- Sincroniza cada pedido nuevo con el registro CRM correspondiente.
create or replace function public.sync_order_customer()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_phone text;
  v_customer_id uuid;
begin
  v_phone := public.normalize_customer_phone(new.customer_phone);
  if length(v_phone) < 10 then return new; end if;

  insert into public.customers(full_name, phone, phone_normalized, department, city, neighborhood, address, last_order_at)
  values (new.customer_name, new.customer_phone, v_phone, new.department, new.city, new.neighborhood, new.address, new.created_at)
  on conflict (phone_normalized) do update set
    full_name = excluded.full_name,
    phone = excluded.phone,
    department = excluded.department,
    city = excluded.city,
    neighborhood = excluded.neighborhood,
    address = excluded.address,
    last_order_at = greatest(coalesce(customers.last_order_at, excluded.last_order_at), excluded.last_order_at),
    updated_at = now()
  returning id into v_customer_id;

  update public.orders set customer_id = v_customer_id where id = new.id and customer_id is distinct from v_customer_id;
  return new;
end;
$$;

drop trigger if exists trg_sync_order_customer on public.orders;
create trigger trg_sync_order_customer
  after insert on public.orders
  for each row execute function public.sync_order_customer();

-- Relaciona pedidos anteriores con el CRM.
insert into public.customers(full_name, phone, phone_normalized, department, city, neighborhood, address, last_order_at)
select distinct on (public.normalize_customer_phone(customer_phone))
  customer_name, customer_phone, public.normalize_customer_phone(customer_phone),
  department, city, neighborhood, address, created_at
from public.orders
where length(public.normalize_customer_phone(customer_phone)) >= 10
order by public.normalize_customer_phone(customer_phone), created_at desc
on conflict (phone_normalized) do update set
  full_name = excluded.full_name, phone = excluded.phone,
  department = excluded.department, city = excluded.city,
  neighborhood = excluded.neighborhood, address = excluded.address,
  last_order_at = greatest(coalesce(customers.last_order_at, excluded.last_order_at), excluded.last_order_at);

update public.orders o
set customer_id = c.id
from public.customers c
where o.customer_id is null
  and public.normalize_customer_phone(o.customer_phone) = c.phone_normalized;

-- Calcula métricas desde pedidos no cancelados; no almacena cifras duplicadas.
create or replace function public.admin_update_customer_profile(
  p_customer_id uuid,
  p_notes text,
  p_tags text[]
) returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  if length(coalesce(p_notes,'')) > 5000 then raise exception 'Las notas no pueden superar 5000 caracteres'; end if;
  if coalesce(array_length(p_tags,1),0) > 20 then raise exception 'Máximo 20 etiquetas'; end if;
  update public.customers
  set notes = nullif(trim(coalesce(p_notes,'')), ''),
      tags = coalesce(p_tags,'{}'),
      updated_at = now()
  where id = p_customer_id;
  if not found then raise exception 'Cliente no encontrado'; end if;
end;
$$;
revoke all on function public.admin_update_customer_profile(uuid,text,text[]) from public;
grant execute on function public.admin_update_customer_profile(uuid,text,text[]) to authenticated;
