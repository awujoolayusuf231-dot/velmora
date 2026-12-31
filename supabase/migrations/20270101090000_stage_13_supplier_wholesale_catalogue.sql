-- Stage 13: supplier-owned wholesale catalogue, separate from retail vendor products.
create table if not exists public.supplier_catalogue_items (
 id uuid primary key default gen_random_uuid(),
 supplier_id uuid not null references public.suppliers(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 3 and 160),
 supplier_sku text,
 category_name text,
 description text,
 wholesale_price numeric(12,2) not null check (wholesale_price > 0),
 minimum_order_quantity integer not null default 1 check (minimum_order_quantity > 0),
 available_quantity integer not null default 0 check (available_quantity >= 0),
 lead_time_days integer check (lead_time_days is null or lead_time_days >= 0),
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 admin_note text,
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists supplier_catalogue_supplier_status_idx
 on public.supplier_catalogue_items(supplier_id,status,created_at desc);
create index if not exists supplier_catalogue_status_created_idx
 on public.supplier_catalogue_items(status,created_at desc);
alter table public.supplier_catalogue_items enable row level security;
revoke all on public.supplier_catalogue_items from anon,authenticated;
grant select,insert,update,delete on public.supplier_catalogue_items to authenticated;
drop policy if exists supplier_catalogue_owner_read on public.supplier_catalogue_items;
create policy supplier_catalogue_owner_read on public.supplier_catalogue_items for select to authenticated
using (exists(select 1 from public.suppliers s where s.id=supplier_id and s.user_id=(select auth.uid())));
drop policy if exists supplier_catalogue_owner_insert on public.supplier_catalogue_items;
create policy supplier_catalogue_owner_insert on public.supplier_catalogue_items for insert to authenticated
with check (status='pending' and exists(select 1 from public.suppliers s where s.id=supplier_id and s.user_id=(select auth.uid()) and s.account_status='approved' and s.is_active=true));
drop policy if exists supplier_catalogue_owner_update on public.supplier_catalogue_items;
create policy supplier_catalogue_owner_update on public.supplier_catalogue_items for update to authenticated
using (status in ('pending','rejected') and exists(select 1 from public.suppliers s where s.id=supplier_id and s.user_id=(select auth.uid()) and s.account_status='approved' and s.is_active=true))
with check (status='pending' and exists(select 1 from public.suppliers s where s.id=supplier_id and s.user_id=(select auth.uid()) and s.account_status='approved' and s.is_active=true));
drop policy if exists supplier_catalogue_owner_delete on public.supplier_catalogue_items;
create policy supplier_catalogue_owner_delete on public.supplier_catalogue_items for delete to authenticated
using (status in ('pending','rejected') and exists(select 1 from public.suppliers s where s.id=supplier_id and s.user_id=(select auth.uid()) and s.account_status='approved' and s.is_active=true));
drop policy if exists supplier_catalogue_admin_all on public.supplier_catalogue_items;
create policy supplier_catalogue_admin_all on public.supplier_catalogue_items for all to authenticated
using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
create or replace function public.enforce_supplier_catalogue_review()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if exists(select 1 from public.suppliers s where s.id=new.supplier_id and s.user_id=(select auth.uid()))
 and not exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin') then
   new.status:='pending'; new.admin_note:=null; new.reviewed_by:=null; new.reviewed_at:=null;
 end if;
 new.updated_at:=now();
 return new;
end; $$;
revoke all on function public.enforce_supplier_catalogue_review() from public,anon,authenticated;
drop trigger if exists enforce_supplier_catalogue_review_trigger on public.supplier_catalogue_items;
create trigger enforce_supplier_catalogue_review_trigger before insert or update on public.supplier_catalogue_items
for each row execute function public.enforce_supplier_catalogue_review();
comment on table public.supplier_catalogue_items is 'Supplier-managed wholesale offers, moderated by Velmora and kept separate from public retail products.';
