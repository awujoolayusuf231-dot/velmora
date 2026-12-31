-- Stage 12: public vendor storefront foundation and supplier wholesale catalogue ownership.
alter table public.vendors
  add column if not exists store_slug text,
  add column if not exists store_description text,
  add column if not exists logo_url text,
  add column if not exists banner_url text,
  add column if not exists store_notice text;
create unique index if not exists vendors_store_slug_unique
  on public.vendors (lower(store_slug)) where store_slug is not null;
alter table public.suppliers
  add column if not exists supplier_slug text,
  add column if not exists description text,
  add column if not exists logo_url text;
create unique index if not exists suppliers_slug_unique
  on public.suppliers (lower(supplier_slug)) where supplier_slug is not null;

alter table public.products
  add column if not exists vendor_id uuid references public.vendors(id) on delete set null,
  add column if not exists supplier_id uuid references public.suppliers(id) on delete set null;
create index if not exists products_vendor_published_idx
  on public.products(vendor_id, is_published, created_at desc);
create index if not exists products_supplier_idx on public.products(supplier_id);

-- Approved vendors can manage only their own products. Admin policies remain in force.
drop policy if exists products_vendor_read on public.products;
create policy products_vendor_read on public.products for select to authenticated
using (exists (
  select 1 from public.vendors v
  where v.id = products.vendor_id and v.user_id = (select auth.uid())
));
drop policy if exists products_vendor_insert on public.products;
create policy products_vendor_insert on public.products for insert to authenticated
with check (
  vendor_id is not null and exists (
    select 1 from public.vendors v
    where v.id = products.vendor_id and v.user_id = (select auth.uid())
      and v.account_status = 'approved' and v.is_active = true
  )
);
drop policy if exists products_vendor_update on public.products;
create policy products_vendor_update on public.products for update to authenticated
using (exists (
  select 1 from public.vendors v
  where v.id = products.vendor_id and v.user_id = (select auth.uid())
    and v.account_status = 'approved' and v.is_active = true
))
with check (exists (
  select 1 from public.vendors v
  where v.id = products.vendor_id and v.user_id = (select auth.uid())
    and v.account_status = 'approved' and v.is_active = true
));
drop policy if exists products_vendor_delete on public.products;
create policy products_vendor_delete on public.products for delete to authenticated
using (exists (
  select 1 from public.vendors v
  where v.id = products.vendor_id and v.user_id = (select auth.uid())
    and v.account_status = 'approved' and v.is_active = true
));

-- Public profile reads are limited to approved, active partners. No bank/payment details are stored here.
drop policy if exists vendors_public_storefront_read on public.vendors;
create policy vendors_public_storefront_read on public.vendors for select to anon, authenticated
using (account_status = 'approved' and is_active = true and store_slug is not null);

comment on column public.products.vendor_id is 'Owning vendor for vendor marketplace products; null for Velmora-owned products.';
comment on column public.products.supplier_id is 'Wholesale source supplier; supplier products are not automatically public retail listings.';
