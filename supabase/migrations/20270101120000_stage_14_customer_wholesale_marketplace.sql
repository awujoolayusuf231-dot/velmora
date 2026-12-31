-- Stage 14: publish approved supplier offers to a separate wholesale shopping experience.
alter table public.products
  add column if not exists supplier_catalogue_item_id uuid references public.supplier_catalogue_items(id) on delete set null,
  add column if not exists minimum_order_quantity integer not null default 1 check (minimum_order_quantity > 0),
  add column if not exists supplier_display_name text;
create unique index if not exists products_supplier_catalogue_item_uidx
  on public.products(supplier_catalogue_item_id) where supplier_catalogue_item_id is not null;

alter table public.supplier_catalogue_items
  add column if not exists public_product_id uuid references public.products(id) on delete set null;
grant select on public.supplier_catalogue_items to anon, authenticated;
alter table public.supplier_catalogue_items drop constraint if exists supplier_catalogue_moq_checkout_limit;
alter table public.supplier_catalogue_items add constraint supplier_catalogue_moq_checkout_limit check (minimum_order_quantity between 1 and 50);

drop policy if exists supplier_catalogue_public_approved_read on public.supplier_catalogue_items;
create policy supplier_catalogue_public_approved_read
  on public.supplier_catalogue_items for select to anon, authenticated
  using (
    status = 'approved'
    and public_product_id is not null
    and exists (select 1 from public.products p where p.id = public_product_id and p.is_published = true)
  );

-- Prevent supplier-owned updates from forging the product mirror reference.
create or replace function public.enforce_supplier_catalogue_review()
returns trigger language plpgsql security definer set search_path = ''
as $stage14$
begin
  if exists(select 1 from public.suppliers s where s.id=new.supplier_id and s.user_id=(select auth.uid()))
     and not exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin') then
    new.status := 'pending';
    new.admin_note := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    if tg_op = 'INSERT' then
      new.public_product_id := null;
    else
      new.public_product_id := old.public_product_id;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$stage14$;
revoke all on function public.enforce_supplier_catalogue_review() from public, anon, authenticated;

create or replace function public.sync_approved_supplier_offer_to_product()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text;
  v_product_id uuid;
  v_supplier_name text;
begin
  if new.status = 'approved'
     and exists (select 1 from public.suppliers s where s.id = new.supplier_id and s.account_status = 'approved' and s.is_active = true) then
    select s.name into v_supplier_name from public.suppliers s where s.id = new.supplier_id;
    v_slug := trim(both '-' from regexp_replace(lower(new.name), '[^a-z0-9]+', '-', 'g')) || '-wholesale-' || substr(replace(new.id::text, '-', ''), 1, 8);
    if new.public_product_id is not null then
      update public.products
      set name = new.name,
          slug = v_slug,
          sku = case when nullif(trim(coalesce(new.supplier_sku, '')), '') is null then null else 'SUP-' || substr(replace(new.supplier_id::text, '-', ''), 1, 8) || '-' || substr(replace(new.id::text, '-', ''), 1, 8) end,
          short_description = left(coalesce(new.description, ''), 240),
          description = new.description,
          price = new.wholesale_price,
          stock_quantity = new.available_quantity,
          track_inventory = true,
          is_published = true,
          supplier_id = new.supplier_id,
          vendor_id = null,
          supplier_catalogue_item_id = new.id,
          minimum_order_quantity = new.minimum_order_quantity,
          supplier_display_name = v_supplier_name,
          product_type = 'physical',
          updated_at = now()
      where id = new.public_product_id
      returning id into v_product_id;
    end if;
    if v_product_id is null then
      insert into public.products (
        name, slug, sku, short_description, description, product_type, price, currency,
        stock_quantity, track_inventory, is_published, is_featured, specifications,
        supplier_id, vendor_id, supplier_catalogue_item_id, minimum_order_quantity, supplier_display_name
      ) values (
        new.name, v_slug,
        case when nullif(trim(coalesce(new.supplier_sku, '')), '') is null then null else 'SUP-' || substr(replace(new.supplier_id::text, '-', ''), 1, 8) || '-' || substr(replace(new.id::text, '-', ''), 1, 8) end,
        left(coalesce(new.description, ''), 240), new.description, 'physical', new.wholesale_price, 'NGN',
        new.available_quantity, true, true, false, '[]'::jsonb,
        new.supplier_id, null, new.id, new.minimum_order_quantity, v_supplier_name
      ) returning id into v_product_id;
    end if;
    update public.supplier_catalogue_items set public_product_id = v_product_id where id = new.id;
  elsif tg_op = 'UPDATE' and old.public_product_id is not null then
    update public.products set is_published = false, updated_at = now()
    where id = old.public_product_id and supplier_catalogue_item_id = old.id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_approved_supplier_offer_to_product() from public, anon, authenticated;
drop trigger if exists sync_approved_supplier_offer_to_product_trigger on public.supplier_catalogue_items;
create trigger sync_approved_supplier_offer_to_product_trigger
  after insert or update of status, name, supplier_sku, description, wholesale_price, minimum_order_quantity, available_quantity, supplier_id
  on public.supplier_catalogue_items
  for each row execute function public.sync_approved_supplier_offer_to_product();

create or replace function public.enforce_supplier_product_moq()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_minimum integer;
  v_name text;
begin
  select p.minimum_order_quantity, p.name into v_minimum, v_name
  from public.products p where p.id = new.product_id and p.supplier_id is not null;
  if found and new.quantity < v_minimum then
    raise exception 'The minimum order for % is % units.', v_name, v_minimum using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_supplier_product_moq() from public, anon, authenticated;
drop trigger if exists enforce_supplier_product_moq_trigger on public.order_items;
create trigger enforce_supplier_product_moq_trigger
  before insert or update of product_id, quantity on public.order_items
  for each row execute function public.enforce_supplier_product_moq();

comment on column public.products.minimum_order_quantity is 'Minimum quantity required when purchasing a supplier wholesale listing; vendor retail products default to 1.';

create or replace function public.sync_supplier_account_product_visibility()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.account_status <> 'approved' or new.is_active is not true then
    update public.products set is_published = false, updated_at = now()
    where supplier_id = new.id and supplier_catalogue_item_id is not null;
  else
    update public.products p set is_published = true, updated_at = now()
    from public.supplier_catalogue_items s
    where p.supplier_catalogue_item_id = s.id
      and s.supplier_id = new.id and s.status = 'approved';
  end if;
  return new;
end;
$$;
revoke all on function public.sync_supplier_account_product_visibility() from public, anon, authenticated;
drop trigger if exists sync_supplier_account_product_visibility_trigger on public.suppliers;
create trigger sync_supplier_account_product_visibility_trigger
  after update of account_status, is_active on public.suppliers
  for each row execute function public.sync_supplier_account_product_visibility();
