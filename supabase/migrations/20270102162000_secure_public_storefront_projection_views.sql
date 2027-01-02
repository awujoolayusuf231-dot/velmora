-- Replace SECURITY DEFINER storefront views with invoker views over
-- dedicated public projection tables. The projections contain only fields
-- intended for public storefront display, never supplier/vendor contact data.

create table if not exists public.vendor_storefront_public (
  id uuid primary key,
  business_name text not null,
  store_slug text not null unique,
  store_description text,
  about text,
  logo_url text,
  banner_url text,
  store_notice text
);

create table if not exists public.supplier_storefront_public (
  id uuid primary key,
  name text not null,
  supplier_slug text not null unique,
  description text,
  logo_url text
);

alter table public.vendor_storefront_public enable row level security;
alter table public.supplier_storefront_public enable row level security;

drop policy if exists vendor_storefront_public_read on public.vendor_storefront_public;
create policy vendor_storefront_public_read on public.vendor_storefront_public
  for select to anon, authenticated using (true);

drop policy if exists supplier_storefront_public_read on public.supplier_storefront_public;
create policy supplier_storefront_public_read on public.supplier_storefront_public
  for select to anon, authenticated using (true);

revoke all on public.vendor_storefront_public from public, anon, authenticated;
revoke all on public.supplier_storefront_public from public, anon, authenticated;
grant select on public.vendor_storefront_public to anon, authenticated;
grant select on public.supplier_storefront_public to anon, authenticated;

insert into public.vendor_storefront_public
  (id,business_name,store_slug,store_description,about,logo_url,banner_url,store_notice)
select id,business_name,store_slug,store_description,about,logo_url,banner_url,store_notice
from public.vendors
where account_status='approved' and is_active=true
  and store_slug is not null and btrim(store_slug)<>''
on conflict (id) do update set
  business_name=excluded.business_name, store_slug=excluded.store_slug,
  store_description=excluded.store_description, about=excluded.about,
  logo_url=excluded.logo_url, banner_url=excluded.banner_url, store_notice=excluded.store_notice;

insert into public.supplier_storefront_public
  (id,name,supplier_slug,description,logo_url)
select id,name,supplier_slug,description,logo_url
from public.suppliers
where account_status='approved' and is_active=true
  and supplier_slug is not null and btrim(supplier_slug)<>''
on conflict (id) do update set
  name=excluded.name, supplier_slug=excluded.supplier_slug,
  description=excluded.description, logo_url=excluded.logo_url;

create or replace function private.sync_vendor_storefront_public()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op='DELETE' then
    delete from public.vendor_storefront_public where id=old.id;
    return old;
  end if;
  if new.account_status='approved' and new.is_active=true
     and new.store_slug is not null and btrim(new.store_slug)<>'' then
    insert into public.vendor_storefront_public
      (id,business_name,store_slug,store_description,about,logo_url,banner_url,store_notice)
    values (new.id,new.business_name,new.store_slug,new.store_description,new.about,new.logo_url,new.banner_url,new.store_notice)
    on conflict (id) do update set
      business_name=excluded.business_name,store_slug=excluded.store_slug,
      store_description=excluded.store_description,about=excluded.about,
      logo_url=excluded.logo_url,banner_url=excluded.banner_url,store_notice=excluded.store_notice;
  else
    delete from public.vendor_storefront_public where id=new.id;
  end if;
  return new;
end;
$$;

create or replace function private.sync_supplier_storefront_public()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op='DELETE' then
    delete from public.supplier_storefront_public where id=old.id;
    return old;
  end if;
  if new.account_status='approved' and new.is_active=true
     and new.supplier_slug is not null and btrim(new.supplier_slug)<>'' then
    insert into public.supplier_storefront_public
      (id,name,supplier_slug,description,logo_url)
    values (new.id,new.name,new.supplier_slug,new.description,new.logo_url)
    on conflict (id) do update set
      name=excluded.name,supplier_slug=excluded.supplier_slug,
      description=excluded.description,logo_url=excluded.logo_url;
  else
    delete from public.supplier_storefront_public where id=new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.sync_vendor_storefront_public() from public, anon, authenticated;
revoke all on function private.sync_supplier_storefront_public() from public, anon, authenticated;

drop trigger if exists sync_vendor_storefront_public on public.vendors;
create trigger sync_vendor_storefront_public after insert or update or delete on public.vendors
for each row execute function private.sync_vendor_storefront_public();

drop trigger if exists sync_supplier_storefront_public on public.suppliers;
create trigger sync_supplier_storefront_public after insert or update or delete on public.suppliers
for each row execute function private.sync_supplier_storefront_public();

create or replace view public.vendor_storefronts
with (security_barrier=true, security_invoker=true)
as select id,business_name,store_slug,store_description,about,logo_url,banner_url,store_notice
from public.vendor_storefront_public;

create or replace view public.supplier_storefronts
with (security_barrier=true, security_invoker=true)
as select id,name,supplier_slug,description,logo_url
from public.supplier_storefront_public;

grant select on public.vendor_storefronts to anon, authenticated;
grant select on public.supplier_storefronts to anon, authenticated;
