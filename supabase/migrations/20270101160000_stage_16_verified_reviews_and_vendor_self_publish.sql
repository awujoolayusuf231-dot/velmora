-- Stage 16: verified-purchase reviews publish automatically; vendor products publish without admin moderation.
alter table public.product_reviews alter column status set default 'approved';

drop policy if exists "Customers can review delivered paid items" on public.product_reviews;
create policy "Customers can review delivered paid items"
on public.product_reviews for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'approved'
  and exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.id = product_reviews.order_id
      and oi.id = product_reviews.order_item_id
      and oi.product_id = product_reviews.product_id
      and o.user_id = (select auth.uid())
      and o.status = 'delivered'
      and o.payment_status = 'paid'
  )
);

update public.product_reviews r
set status = 'approved', updated_at = now()
from public.orders o
join public.order_items oi on oi.order_id = o.id
where r.status = 'pending'
  and o.id = r.order_id
  and oi.id = r.order_item_id
  and oi.product_id = r.product_id
  and o.user_id = r.user_id
  and o.status = 'delivered'
  and o.payment_status = 'paid';

drop policy if exists "Admins can moderate product reviews" on public.product_reviews;
create unique index if not exists product_reviews_one_per_order_item_uidx
  on public.product_reviews(order_item_id);

comment on table public.product_reviews is 'Reviews are immediately visible after RLS verifies the signed-in customer paid for and received the reviewed order item.';

-- Publish any existing pending vendor listings for approved, active vendors.
update public.products p
set is_published = true, updated_at = now()
from public.vendors v
where p.vendor_id = v.id
  and p.supplier_id is null
  and p.supplier_catalogue_item_id is null
  and p.is_published = false
  and v.account_status = 'approved'
  and v.is_active = true;
