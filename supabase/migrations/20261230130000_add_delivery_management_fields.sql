alter table public.orders
  add column if not exists delivery_fee_status text not null default 'not_quoted'
    check (delivery_fee_status in ('not_quoted','quoted','accepted','declined','waived')),
  add column if not exists delivery_partner_name text,
  add column if not exists delivery_partner_phone text,
  add column if not exists delivery_fee_quoted numeric(12,2),
  add column if not exists delivery_fee_note text,
  add column if not exists delivery_reference text,
  add column if not exists delivery_updated_at timestamptz;

comment on column public.orders.delivery_fee_status is 'Separate delivery charge workflow; never included in order total.';
comment on column public.orders.delivery_fee_quoted is 'Delivery charge quoted separately from product subtotal and payment total.';
