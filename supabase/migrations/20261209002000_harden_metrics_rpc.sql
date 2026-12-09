-- Harden the SECURITY DEFINER metrics RPC against search_path substitution.
-- The public route still needs execute access, so keep the function narrow and
-- fully qualify every object. Rate limiting at the HTTP edge remains required.

create or replace function public.increment_product_metric(p_id uuid, p_column text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_column = 'views' then
    update public.products
      set views = views + 1
      where id = p_id
        and status <> 'agotado'
        and stock > 0;
  elsif p_column = 'whatsapp_clicks' then
    update public.products
      set whatsapp_clicks = whatsapp_clicks + 1
      where id = p_id
        and status <> 'agotado'
        and stock > 0;
  end if;
end;
$$;

revoke all on function public.increment_product_metric(uuid, text) from public;
grant execute on function public.increment_product_metric(uuid, text) to anon, authenticated;
