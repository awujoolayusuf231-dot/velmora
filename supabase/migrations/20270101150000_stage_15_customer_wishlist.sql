-- Stage 15: customer wishlist and saved products.
create table if not exists public.customer_wishlists (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index if not exists customer_wishlists_user_created_idx
  on public.customer_wishlists(user_id, created_at desc);
alter table public.customer_wishlists enable row level security;
grant select, insert, delete on public.customer_wishlists to authenticated;
drop policy if exists customer_wishlists_select_own on public.customer_wishlists;
create policy customer_wishlists_select_own on public.customer_wishlists
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists customer_wishlists_insert_own on public.customer_wishlists;
create policy customer_wishlists_insert_own on public.customer_wishlists
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists customer_wishlists_delete_own on public.customer_wishlists;
create policy customer_wishlists_delete_own on public.customer_wishlists
  for delete to authenticated using (user_id = (select auth.uid()));
