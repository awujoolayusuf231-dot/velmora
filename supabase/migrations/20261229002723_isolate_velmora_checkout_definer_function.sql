create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.create_velmora_order(jsonb,text,text,jsonb,text) set schema private;
alter function private.create_velmora_order(jsonb,text,text,jsonb,text) rename to create_velmora_order_internal;

revoke all on function private.create_velmora_order_internal(jsonb,text,text,jsonb,text) from public, anon;
grant execute on function private.create_velmora_order_internal(jsonb,text,text,jsonb,text) to authenticated;

create function public.create_velmora_order(
  p_items jsonb, p_customer_name text, p_customer_phone text,
  p_delivery_address jsonb, p_customer_note text default null
)
returns jsonb language sql security invoker set search_path = ''
as $$
  select private.create_velmora_order_internal(
    p_items, p_customer_name, p_customer_phone, p_delivery_address, p_customer_note
  );
$$;

revoke all on function public.create_velmora_order(jsonb,text,text,jsonb,text) from public, anon;
grant execute on function public.create_velmora_order(jsonb,text,text,jsonb,text) to authenticated;

comment on function private.create_velmora_order_internal(jsonb,text,text,jsonb,text)
is 'Private implementation for authenticated Velmora checkout. Public wrapper is SECURITY INVOKER; this internal function validates auth.uid() and performs transactional order creation.';
