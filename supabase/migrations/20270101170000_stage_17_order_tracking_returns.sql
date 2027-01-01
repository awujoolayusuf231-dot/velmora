-- Stage 17: customer return/refund requests and lifecycle notifications
create table if not exists public.return_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_item_id uuid references public.order_items(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('return','refund')),
  reason text not null check (reason in ('damaged','wrong_item','missing_item','not_as_described','changed_mind','other')),
  customer_note text,
  evidence_urls text[] not null default '{}',
  status text not null default 'submitted' check (status in ('submitted','under_review','approved','rejected','item_received','refund_pending','refunded','closed')),
  admin_note text,
  refund_id uuid references public.refunds(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint return_requests_customer_note_length check (customer_note is null or char_length(customer_note) <= 1500),
  constraint return_requests_admin_note_length check (admin_note is null or char_length(admin_note) <= 1500)
);
create index if not exists return_requests_user_created_idx on public.return_requests(user_id,created_at desc);
create index if not exists return_requests_status_created_idx on public.return_requests(status,created_at desc);
alter table public.return_requests enable row level security;
grant select,insert,update on public.return_requests to authenticated;
drop policy if exists return_requests_customer_read on public.return_requests;
create policy return_requests_customer_read on public.return_requests for select to authenticated
using (user_id = (select auth.uid()));
drop policy if exists return_requests_customer_create on public.return_requests;
create policy return_requests_customer_create on public.return_requests for insert to authenticated
with check (
 user_id = (select auth.uid())
 and exists (
  select 1 from public.orders o
  where o.id = order_id and o.user_id = (select auth.uid())
   and o.payment_status = 'paid' and o.status = 'delivered'
 )
 and (order_item_id is null or exists (
  select 1 from public.order_items oi where oi.id = order_item_id and oi.order_id = return_requests.order_id
 ))
 and status = 'submitted' and reviewed_by is null and reviewed_at is null and refund_id is null
);
drop policy if exists return_requests_admin_all on public.return_requests;
create policy return_requests_admin_all on public.return_requests for all to authenticated
using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
create or replace function public.notify_return_request_changes()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' then
  insert into public.notifications(user_id,audience,event_type,title,body,href,metadata)
  select r.user_id,'admin','return_request_created','New customer return/refund request',
   'A customer submitted a '||new.request_type||' request for order '||o.order_number||'.',
   '/admin/returns','{"return_request_id":"' || new.id::text || '"}'::jsonb
  from public.user_roles r cross join public.orders o where r.role='admin' and o.id=new.order_id;
 elsif new.status is distinct from old.status then
  insert into public.notifications(user_id,audience,event_type,title,body,href,metadata)
  select new.user_id,'customer','return_request_updated','Your request has been updated',
   'Your '||new.request_type||' request for order '||o.order_number||' is now '||replace(new.status,'_',' ')||'.',
   '/account/returns','{"return_request_id":"' || new.id::text || '"}'::jsonb
  from public.orders o where o.id=new.order_id;
 end if;
 return new;
end; $$;
drop trigger if exists return_request_notifications on public.return_requests;
create trigger return_request_notifications after insert or update of status on public.return_requests
for each row execute function public.notify_return_request_changes();
