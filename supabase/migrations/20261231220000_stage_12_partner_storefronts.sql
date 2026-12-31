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


-- Vendor owners can update their public storefront presentation; admin approval remains immutable here.
create or replace function public.update_my_vendor_storefront(
  p_store_slug text,
  p_store_description text,
  p_store_notice text
) returns void
language plpgsql security definer set search_path=''
as $function$
declare
  v_slug text := lower(regexp_replace(btrim(coalesce(p_store_slug,'')), '[^a-zA-Z0-9-]+', '-', 'g'));
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if char_length(v_slug) < 3 or char_length(v_slug) > 60 then
    raise exception 'Store URL must be between 3 and 60 characters.';
  end if;
  if exists(select 1 from public.vendors v where lower(v.store_slug)=v_slug and v.user_id<>(select auth.uid())) then
    raise exception 'That store URL is already in use.';
  end if;
  update public.vendors set
    store_slug=v_slug,
    store_description=nullif(left(btrim(coalesce(p_store_description,'')),1200),''),
    store_notice=nullif(left(btrim(coalesce(p_store_notice,'')),300),''),
    updated_at=now()
  where user_id=(select auth.uid());
  if not found then raise exception 'Vendor account not found'; end if;
end;
$function$;
revoke all on function public.update_my_vendor_storefront(text,text,text) from public,anon;
grant execute on function public.update_my_vendor_storefront(text,text,text) to authenticated;

-- Expose only public storefront fields, never vendor login/contact records.
create or replace view public.vendor_storefronts
with (security_barrier = true)
as
select id,business_name,store_slug,store_description,about,logo_url,banner_url,store_notice
from public.vendors
where account_status='approved' and is_active=true and store_slug is not null;
grant select on public.vendor_storefronts to anon,authenticated;
revoke select on public.vendors from anon;
drop policy if exists vendors_public_storefront_read on public.vendors;
