create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique default ('VLM-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  subject text not null check (char_length(trim(subject)) between 4 and 160),
  category text not null default 'general' check (category in ('general','order','payment','delivery','product','return_dispute','account','other')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  status text not null default 'open' check (status in ('open','in_progress','waiting_customer','resolved','closed')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer','admin')),
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists support_tickets_user_created_idx on public.support_tickets(user_id, created_at desc);
create index if not exists support_tickets_status_updated_idx on public.support_tickets(status, updated_at desc);
create index if not exists support_messages_ticket_created_idx on public.support_ticket_messages(ticket_id, created_at);

alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;

drop policy if exists "Customers and admins can view support tickets" on public.support_tickets;
create policy "Customers and admins can view support tickets" on public.support_tickets
for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role = 'admin'
  )
);

drop policy if exists "Customers can create own support tickets" on public.support_tickets;
create policy "Customers can create own support tickets" on public.support_tickets
for insert to authenticated with check (
  user_id = (select auth.uid()) and status = 'open' and priority = 'normal'
  and (order_id is null or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())))
);

drop policy if exists "Admins can update support tickets" on public.support_tickets;
create policy "Admins can update support tickets" on public.support_tickets
for update to authenticated using (
  exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role = 'admin')
) with check (
  exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role = 'admin')
);

drop policy if exists "Customers and admins can view support messages" on public.support_ticket_messages;
create policy "Customers and admins can view support messages" on public.support_ticket_messages
for select to authenticated using (
  exists (
    select 1 from public.support_tickets t
    where t.id = ticket_id and (
      t.user_id = (select auth.uid()) or exists (
        select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role = 'admin'
      )
    )
  )
);

drop policy if exists "Customers can send messages on own tickets" on public.support_ticket_messages;
create policy "Customers can send messages on own tickets" on public.support_ticket_messages
for insert to authenticated with check (
  sender_id = (select auth.uid()) and sender_role = 'customer'
  and exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = (select auth.uid()) and t.status not in ('resolved','closed'))
);

drop policy if exists "Admins can send support replies" on public.support_ticket_messages;
create policy "Admins can send support replies" on public.support_ticket_messages
for insert to authenticated with check (
  sender_id = (select auth.uid()) and sender_role = 'admin'
  and exists (select 1 from public.user_roles ur where ur.user_id = (select auth.uid()) and ur.role = 'admin')
);

create or replace function public.touch_support_ticket_after_message()
returns trigger language plpgsql security definer set search_path = '' as $stage18$
begin
  update public.support_tickets set last_message_at = new.created_at, updated_at = now()
  where id = new.ticket_id;
  if new.sender_role = 'customer' then
    insert into public.notifications (user_id,audience,event_type,title,body,href,metadata)
    select ur.user_id,'admin','support_message_received','New support message','A customer replied to a support ticket.','/admin/support',jsonb_build_object('ticket_id',new.ticket_id)
    from public.user_roles ur where ur.role = 'admin';
  else
    insert into public.notifications (user_id,audience,event_type,title,body,href,metadata)
    select t.user_id,'customer','support_reply_received','Velmora replied to your support request.','/account/support',jsonb_build_object('ticket_id',new.ticket_id)
    from public.support_tickets t where t.id = new.ticket_id;
  end if;
  return new;
end;
$stage18$;

drop trigger if exists support_message_touch_ticket on public.support_ticket_messages;
create trigger support_message_touch_ticket after insert on public.support_ticket_messages
for each row execute function public.touch_support_ticket_after_message();
revoke execute on function public.touch_support_ticket_after_message() from public, anon, authenticated;

create or replace function public.notify_support_ticket_status()
returns trigger language plpgsql security definer set search_path = '' as $stage18$
begin
  if new.status is distinct from old.status then
    insert into public.notifications (user_id,audience,event_type,title,body,href,metadata)
    values (new.user_id,'customer','support_ticket_status','Support request updated',
      'Your support request ' || new.ticket_number || ' is now ' || replace(new.status,'_',' ') || '.',
      '/account/support',jsonb_build_object('ticket_id',new.id,'status',new.status));
  end if;
  return new;
end;
$stage18$;

drop trigger if exists support_ticket_status_notification on public.support_tickets;
create trigger support_ticket_status_notification after update of status on public.support_tickets
for each row execute function public.notify_support_ticket_status();
revoke execute on function public.notify_support_ticket_status() from public, anon, authenticated;

grant select, insert, update on public.support_tickets to authenticated;
grant select, insert on public.support_ticket_messages to authenticated;
