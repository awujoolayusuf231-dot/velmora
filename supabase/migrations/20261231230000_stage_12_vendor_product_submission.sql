-- Stage 12: vendor product submission and moderation safeguards.
-- Vendors can create their own unpublished products and upload associated photos.
-- Only admins can publish or feature vendor products.

create or replace function public.enforce_vendor_product_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.vendor_id is not null
     and exists (
       select 1 from public.vendors v
       where v.id = new.vendor_id
         and v.user_id = (select auth.uid())
     )
     and not exists (
       select 1 from public.user_roles r
       where r.user_id = (select auth.uid()) and r.role = 'admin'
     ) then
    new.is_published := false;
    new.is_featured := false;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_vendor_product_review() from public, anon, authenticated;
drop trigger if exists enforce_vendor_product_review_trigger on public.products;
create trigger enforce_vendor_product_review_trigger
before insert or update on public.products
for each row execute function public.enforce_vendor_product_review();

drop policy if exists product_images_vendor_read on public.product_images;
create policy product_images_vendor_read on public.product_images
for select to authenticated
using (exists (
  select 1 from public.products p
  join public.vendors v on v.id = p.vendor_id
  where p.id = product_images.product_id
    and v.user_id = (select auth.uid())
    and v.account_status = 'approved' and v.is_active = true
));

drop policy if exists product_images_vendor_insert on public.product_images;
create policy product_images_vendor_insert on public.product_images
for insert to authenticated
with check (exists (
  select 1 from public.products p
  join public.vendors v on v.id = p.vendor_id
  where p.id = product_images.product_id
    and v.user_id = (select auth.uid())
    and v.account_status = 'approved' and v.is_active = true
));

drop policy if exists product_images_vendor_delete on public.product_images;
create policy product_images_vendor_delete on public.product_images
for delete to authenticated
using (exists (
  select 1 from public.products p
  join public.vendors v on v.id = p.vendor_id
  where p.id = product_images.product_id
    and v.user_id = (select auth.uid())
    and v.account_status = 'approved' and v.is_active = true
));

drop policy if exists velmora_vendor_product_image_upload on storage.objects;
create policy velmora_vendor_product_image_upload on storage.objects
for insert to authenticated
with check (
  bucket_id = 'velmora-product-images'
  and exists (
    select 1 from public.products p
    join public.vendors v on v.id = p.vendor_id
    where p.id::text = split_part(storage.objects.name, '/', 1)
      and v.user_id = (select auth.uid())
      and v.account_status = 'approved' and v.is_active = true
  )
);

drop policy if exists velmora_vendor_product_image_delete on storage.objects;
create policy velmora_vendor_product_image_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'velmora-product-images'
  and exists (
    select 1 from public.products p
    join public.vendors v on v.id = p.vendor_id
    where p.id::text = split_part(storage.objects.name, '/', 1)
      and v.user_id = (select auth.uid())
      and v.account_status = 'approved' and v.is_active = true
  )
);
