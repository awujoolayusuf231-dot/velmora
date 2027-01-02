-- Stage 19: vendor-specific order fulfilment workspace.
create table if not exists public.vendor_order_fulfilments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete restrict,
  order_number text not null,
  customer_name text not null,
  customer_phone text,
  delivery_address jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  payment_status text not null default 'paid' check (payment_status = 'paid'),
  status text not null default 'pending' check (status in ('pending','accepted','packing','ready_for_dispatch','dispatched','delivered','cancelled')),
  carrier text,
  tracking_reference text,
  vendor_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(order_id,vendor_id),
  constraint vendor_fulfilment_note_length check (vendor_note is null or char_length(vendor_note) <= 1000),
  constraint vendor_fulfilment_carrier_length check (carrier is null or char_length(carrier) <= 120),
  constraint vendor_fulfilment_tracking_length check (tracking_reference is null or char_length(tracking_reference) <= 180)
);

create index if not exists vendor_fulfilments_vendor_created_idx
on public.vendor_order_fulfilments(vendor_id,created_at desc);
create index if not exists vendor_fulfilments_customer_order_idx
on public.vendor_order_fulfilments(user_id,order_id);

alter table public.vendor_order_fulfilments enable row level security;
revoke all on public.vendor_order_fulfilments from anon, authenticated;
grant select on public.vendor_order_fulfilments to authenticated;

drop policy if exists vendor_fulfilments_vendor_read on public.vendor_order_fulfilments;
create policy vendor_fulfilments_vendor_read on public.vendor_order_fulfilments
for select to authenticated using (
  exists(select 1 from public.vendors v where v.id=vendor_id and v.user_id=(select auth.uid())
    and v.account_status='approved' and v.is_active=true)
);
drop policy if exists vendor_fulfilments_customer_read on public.vendor_order_fulfilments;
create policy vendor_fulfilments_customer_read on public.vendor_order_fulfilments
for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists vendor_fulfilments_admin_read on public.vendor_order_fulfilments;
create policy vendor_fulfilments_admin_read on public.vendor_order_fulfilments
for select to authenticated using (
  exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin')
);

create or replace function public.create_vendor_fulfilments_for_paid_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.payment_status <> 'paid' then return new; end if;

  insert into public.vendor_order_fulfilments
    (order_id,user_id,vendor_id,order_number,customer_name,customer_phone,delivery_address,items,subtotal,payment_status)
  select
    new.id,new.user_id,p.vendor_id,new.order_number,new.customer_name,new.customer_phone,
    coalesce(new.delivery_address,'{}'::jsonb),
    jsonb_agg(jsonb_build_object(
      'order_item_id',oi.id,'product_id',oi.product_id,'product_name',oi.product_name,
      'sku',oi.sku,'variant_details',oi.variant_details,'quantity',oi.quantity,
      'unit_price',oi.unit_price,'line_total',oi.line_total
    ) order by oi.created_at),
    sum(oi.line_total),'paid'
  from public.order_items oi
  join public.products p on p.id=oi.product_id
  where oi.order_id=new.id and p.vendor_id is not null
  group by p.vendor_id
  on conflict(order_id,vendor_id) do nothing;

  return new;
end;
$$;

drop trigger if exists create_vendor_fulfilments_after_payment on public.orders;
create trigger create_vendor_fulfilments_after_payment
after insert or update of payment_status on public.orders
for each row execute function public.create_vendor_fulfilments_for_paid_order();

-- Backfill orders already paid before this stage.
insert into public.vendor_order_fulfilments
  (order_id,user_id,vendor_id,order_number,customer_name,customer_phone,delivery_address,items,subtotal,payment_status)
select
  o.id,o.user_id,p.vendor_id,o.order_number,o.customer_name,o.customer_phone,
  coalesce(o.delivery_address,'{}'::jsonb),
  jsonb_agg(jsonb_build_object(
    'order_item_id',oi.id,'product_id',oi.product_id,'product_name',oi.product_name,
    'sku',oi.sku,'variant_details',oi.variant_details,'quantity',oi.quantity,
    'unit_price',oi.unit_price,'line_total',oi.line_total
  ) order by oi.created_at),
  sum(oi.line_total),'paid'
from public.orders o
join public.order_items oi on oi.order_id=o.id
join public.products p on p.id=oi.product_id
where o.payment_status='paid' and p.vendor_id is not null
group by o.id,p.vendor_id
on conflict(order_id,vendor_id) do nothing;

create or replace function public.update_my_vendor_fulfilment(
  p_fulfilment_id uuid,
  p_status text,
  p_carrier text default null,
  p_tracking_reference text default null,
  p_vendor_note text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.vendor_order_fulfilments%rowtype;
  v_vendor public.vendors%rowtype;
  v_expected text;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select * into v_vendor from public.vendors where user_id=(select auth.uid()) for share;
  if not found or v_vendor.account_status <> 'approved' or not v_vendor.is_active then
    raise exception 'An approved and active vendor account is required';
  end if;

  select * into v_row from public.vendor_order_fulfilments
  where id=p_fulfilment_id and vendor_id=v_vendor.id for update;
  if not found then raise exception 'Vendor order not found'; end if;

  v_expected := case v_row.status
    when 'pending' then 'accepted'
    when 'accepted' then 'packing'
    when 'packing' then 'ready_for_dispatch'
    when 'ready_for_dispatch' then 'dispatched'
    when 'dispatched' then 'delivered'
    else null end;
  if p_status is distinct from v_expected then
    raise exception 'Invalid status transition from % to %',v_row.status,p_status;
  end if;
  if p_status not in ('accepted','packing','ready_for_dispatch','dispatched','delivered') then
    raise exception 'Unsupported fulfilment status';
  end if;
  if p_carrier is not null and char_length(btrim(p_carrier))>120 then raise exception 'Carrier name is too long'; end if;
  if p_tracking_reference is not null and char_length(btrim(p_tracking_reference))>180 then raise exception 'Tracking reference is too long'; end if;
  if p_vendor_note is not null and char_length(btrim(p_vendor_note))>1000 then raise exception 'Vendor note is too long'; end if;
  if p_status='dispatched' and nullif(btrim(coalesce(p_carrier,'')),'') is null then
    raise exception 'Enter the delivery carrier before marking this order as dispatched';
  end if;

  update public.vendor_order_fulfilments
  set status=p_status,
      carrier=coalesce(nullif(btrim(p_carrier),''),carrier),
      tracking_reference=coalesce(nullif(btrim(p_tracking_reference),''),tracking_reference),
      vendor_note=coalesce(nullif(btrim(p_vendor_note),''),vendor_note),
      updated_at=now()
  where id=v_row.id;

  insert into public.notifications(user_id,audience,event_type,title,body,href,metadata)
  values(v_row.user_id,'customer','vendor_fulfilment_updated','Vendor order update',
    'The vendor for order '||v_row.order_number||' updated fulfilment to '||replace(p_status,'_',' ')||'.',
    '/account/orders/'||v_row.order_id::text,
    jsonb_build_object('order_id',v_row.order_id,'vendor_fulfilment_id',v_row.id,'status',p_status));

  return jsonb_build_object('id',v_row.id,'status',p_status,'updated_at',now());
end;
$$;

revoke all on function public.update_my_vendor_fulfilment(uuid,text,text,text,text) from public,anon;
grant execute on function public.update_my_vendor_fulfilment(uuid,text,text,text,text) to authenticated;

comment on table public.vendor_order_fulfilments is
'Vendor-scoped order snapshots. Each vendor can read and advance fulfilment only for its own paid order items; customers can read rows for their own orders.';


create or replace function public.notify_vendor_of_paid_order()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into public.notifications(user_id,audience,event_type,title,body,href,metadata)
  select v.user_id,'vendor','vendor_order_created','New paid customer order',
    'Order '||new.order_number||' includes products from your store.',
    '/vendor/orders',
    jsonb_build_object('order_id',new.order_id,'vendor_fulfilment_id',new.id)
  from public.vendors v where v.id=new.vendor_id and v.user_id is not null;
  return new;
end;
$$;

drop trigger if exists vendor_paid_order_notification on public.vendor_order_fulfilments;
create trigger vendor_paid_order_notification
after insert on public.vendor_order_fulfilments
for each row execute function public.notify_vendor_of_paid_order();


-- Vendor is a supported notification audience for the vendor workspace.
alter table public.notifications drop constraint if exists notifications_audience_check;
alter table public.notifications add constraint notifications_audience_check
check (audience = any (array['customer'::text,'admin'::text,'vendor'::text]));

-- Also handle orders whose payment was already marked paid before their line items were inserted.
create or replace function public.retry_vendor_fulfilment_after_order_item()
returns trigger language plpgsql security definer set search_path=''
as $stage19$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id=new.order_id;
  if not found or v_order.payment_status <> 'paid' then return new; end if;
  insert into public.vendor_order_fulfilments
    (order_id,user_id,vendor_id,order_number,customer_name,customer_phone,delivery_address,items,subtotal,payment_status)
  select
    v_order.id,v_order.user_id,p.vendor_id,v_order.order_number,v_order.customer_name,v_order.customer_phone,
    coalesce(v_order.delivery_address,'{}'::jsonb),
    jsonb_agg(jsonb_build_object(
      'order_item_id',oi.id,'product_id',oi.product_id,'product_name',oi.product_name,
      'sku',oi.sku,'variant_details',oi.variant_details,'quantity',oi.quantity,
      'unit_price',oi.unit_price,'line_total',oi.line_total
    ) order by oi.created_at),
    sum(oi.line_total),'paid'
  from public.order_items oi
  join public.products p on p.id=oi.product_id
  where oi.order_id=v_order.id and p.vendor_id is not null
  group by p.vendor_id
  on conflict(order_id,vendor_id) do update
    set items=excluded.items,subtotal=excluded.subtotal,updated_at=now()
    where public.vendor_order_fulfilments.status='pending';
  return new;
end;
$stage19$;

drop trigger if exists retry_vendor_fulfilment_after_item_insert on public.order_items;
create trigger retry_vendor_fulfilment_after_item_insert
after insert on public.order_items
for each row execute function public.retry_vendor_fulfilment_after_order_item();
