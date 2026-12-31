-- Stage 11: supplier records, purchasing, fulfilment timeline and customer delivery confirmation.

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  contact_name text,
  email text,
  phone text,
  whatsapp text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_suppliers (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  supplier_sku text,
  wholesale_unit_cost numeric(12,2) not null check (wholesale_unit_cost >= 0),
  lead_time_days integer check (lead_time_days is null or lead_time_days >= 0),
  is_preferred boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_suppliers_variant_product_match check (variant_id is null or product_id is not null)
);

create unique index if not exists product_suppliers_unique_product_source
on public.product_suppliers (supplier_id, product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists public.supplier_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  status text not null default 'draft'
    check (status in ('draft','placed','partially_received','received','cancelled')),
  supplier_reference text,
  ordered_at timestamptz,
  expected_delivery_date date,
  notes text,
  total_cost numeric(14,2) not null default 0 check (total_cost >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  received_at timestamptz
);

create table if not exists public.supplier_order_items (
  id uuid primary key default gen_random_uuid(),
  supplier_order_id uuid not null references public.supplier_orders(id) on delete cascade,
  product_supplier_id uuid references public.product_suppliers(id) on delete set null,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete restrict,
  product_name_snapshot text not null,
  variant_name_snapshot text,
  sku text,
  quantity_ordered integer not null check (quantity_ordered > 0),
  quantity_received integer not null default 0 check (quantity_received >= 0),
  unit_cost numeric(12,2) not null check (unit_cost >= 0),
  created_at timestamptz not null default now(),
  constraint supplier_order_item_received_lte_ordered check (quantity_received <= quantity_ordered)
);

create table if not exists public.order_delivery_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  event_type text not null check (event_type in ('packed','ready_for_dispatch','dispatched','in_transit','delivery_attempted','delivered','delivery_exception','note')),
  description text not null check (char_length(btrim(description)) between 2 and 500),
  customer_visible boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists customer_delivery_confirmed_at timestamptz,
  add column if not exists customer_delivery_confirmed_by uuid references auth.users(id) on delete set null;

create index if not exists product_suppliers_product_idx on public.product_suppliers(product_id);
create index if not exists supplier_orders_supplier_status_idx on public.supplier_orders(supplier_id,status,created_at desc);
create index if not exists supplier_order_items_order_idx on public.supplier_order_items(supplier_order_id);
create index if not exists order_delivery_events_order_created_idx on public.order_delivery_events(order_id,created_at);

alter table public.suppliers enable row level security;
alter table public.product_suppliers enable row level security;
alter table public.supplier_orders enable row level security;
alter table public.supplier_order_items enable row level security;
alter table public.order_delivery_events enable row level security;

revoke all on table public.suppliers, public.product_suppliers, public.supplier_orders,
  public.supplier_order_items, public.order_delivery_events from anon, authenticated;
grant select, insert, update, delete on table public.suppliers, public.product_suppliers,
  public.supplier_orders, public.supplier_order_items, public.order_delivery_events to authenticated;

drop policy if exists suppliers_admin_all on public.suppliers;
create policy suppliers_admin_all on public.suppliers for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
with check (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

drop policy if exists product_suppliers_admin_all on public.product_suppliers;
create policy product_suppliers_admin_all on public.product_suppliers for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
with check (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

drop policy if exists supplier_orders_admin_all on public.supplier_orders;
create policy supplier_orders_admin_all on public.supplier_orders for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
with check (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

drop policy if exists supplier_order_items_admin_all on public.supplier_order_items;
create policy supplier_order_items_admin_all on public.supplier_order_items for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
with check (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

drop policy if exists order_delivery_events_admin_all on public.order_delivery_events;
create policy order_delivery_events_admin_all on public.order_delivery_events for all to authenticated
using (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
with check (exists (select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));

drop policy if exists order_delivery_events_customer_read on public.order_delivery_events;
create policy order_delivery_events_customer_read on public.order_delivery_events for select to authenticated
using (customer_visible and exists (
  select 1 from public.orders o where o.id=order_delivery_events.order_id and o.user_id=(select auth.uid())
));

create or replace function public.receive_velmora_supplier_order_item(p_item_id uuid, p_quantity integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_item public.supplier_order_items%rowtype;
  v_po public.supplier_orders%rowtype;
  v_previous integer;
  v_next integer;
  v_remaining integer;
  v_all_received boolean;
begin
  if auth.uid() is null or not exists (
    select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'
  ) then raise exception 'Admin access required'; end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'Receive quantity must be at least one'; end if;

  select * into v_item from public.supplier_order_items where id=p_item_id for update;
  if not found then raise exception 'Supplier order item not found'; end if;
  select * into v_po from public.supplier_orders where id=v_item.supplier_order_id for update;
  if not found then raise exception 'Supplier order not found'; end if;
  if v_po.status not in ('placed','partially_received') then
    raise exception 'Only placed supplier orders can be received';
  end if;
  v_remaining := v_item.quantity_ordered-v_item.quantity_received;
  if p_quantity > v_remaining then raise exception 'Received quantity exceeds outstanding quantity'; end if;

  if v_item.variant_id is not null then
    select stock_quantity into v_previous from public.product_variants
    where id=v_item.variant_id and product_id=v_item.product_id and is_active=true for update;
    if not found then raise exception 'The selected product variant is unavailable'; end if;
    v_next := v_previous+p_quantity;
    update public.product_variants set stock_quantity=v_next where id=v_item.variant_id;
  else
    select stock_quantity into v_previous from public.products
    where id=v_item.product_id and track_inventory=true for update;
    if not found then raise exception 'Product inventory tracking is disabled or product is missing'; end if;
    if exists (select 1 from public.product_variants pv where pv.product_id=v_item.product_id and pv.is_active=true) then
      raise exception 'Choose a product variant for this supplier order item';
    end if;
    v_next := v_previous+p_quantity;
    update public.products set stock_quantity=v_next,updated_at=now() where id=v_item.product_id;
  end if;

  update public.supplier_order_items
  set quantity_received=quantity_received+p_quantity
  where id=v_item.id;

  insert into public.inventory_movements
    (product_id,variant_id,movement_type,quantity_change,previous_quantity,new_quantity,reason,reference,created_by)
  values
    (v_item.product_id,v_item.variant_id,'restock',p_quantity,v_previous,v_next,
     'Supplier order received',v_po.order_number||':'||v_item.id::text,(select auth.uid()));

  select not exists (
    select 1 from public.supplier_order_items i
    where i.supplier_order_id=v_po.id and i.quantity_received < i.quantity_ordered
  ) into v_all_received;

  update public.supplier_orders
  set status=case when v_all_received then 'received' else 'partially_received' end,
      received_at=case when v_all_received then now() else null end,
      updated_at=now()
  where id=v_po.id;

  return jsonb_build_object(
    'supplier_order_id',v_po.id,
    'item_id',v_item.id,
    'quantity_received',v_item.quantity_received+p_quantity,
    'quantity_remaining',v_remaining-p_quantity,
    'new_stock_quantity',v_next,
    'status',case when v_all_received then 'received' else 'partially_received' end
  );
end;
$function$;

revoke all on function public.receive_velmora_supplier_order_item(uuid,integer) from public, anon;
grant execute on function public.receive_velmora_supplier_order_item(uuid,integer) to authenticated;

create or replace function public.confirm_velmora_delivery(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in to confirm delivery'; end if;
  select * into v_order from public.orders where id=p_order_id for update;
  if not found or v_order.user_id is distinct from (select auth.uid()) then
    raise exception 'Order not found';
  end if;
  if v_order.payment_status <> 'paid' then raise exception 'Only paid orders can be confirmed'; end if;
  if v_order.status='delivered' and v_order.customer_delivery_confirmed_at is not null then
    return jsonb_build_object('order_id',v_order.id,'status','delivered','already_confirmed',true);
  end if;
  if v_order.status not in ('dispatched','ready_for_dispatch') then
    raise exception 'Delivery can only be confirmed after dispatch';
  end if;

  update public.orders
  set status='delivered',customer_delivery_confirmed_at=now(),
      customer_delivery_confirmed_by=(select auth.uid()),updated_at=now()
  where id=v_order.id;

  insert into public.order_delivery_events(order_id,event_type,description,customer_visible,created_by)
  values(v_order.id,'delivered','Customer confirmed that the order was received.',true,(select auth.uid()));

  return jsonb_build_object('order_id',v_order.id,'status','delivered','already_confirmed',false);
end;
$function$;

revoke all on function public.confirm_velmora_delivery(uuid) from public, anon;
grant execute on function public.confirm_velmora_delivery(uuid) to authenticated;

comment on table public.suppliers is 'Internal supplier directory. Suppliers do not have Velmora login accounts.';
comment on table public.product_suppliers is 'Internal supplier-to-product sourcing links and wholesale costs.';
comment on table public.supplier_orders is 'Purchase orders placed by Velmora with suppliers.';
comment on table public.order_delivery_events is 'Delivery progress timeline; customer reads are limited to visible events for their own orders.';
