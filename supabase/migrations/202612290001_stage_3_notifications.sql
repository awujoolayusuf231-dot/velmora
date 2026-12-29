
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  audience text not null default 'customer' check (audience in ('customer','admin')),
  event_type text not null,
  title text not null,
  body text not null,
  href text not null default '/account/orders',
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications(user_id, created_at desc);
create index if not exists notifications_audience_created_idx
  on public.notifications(audience, created_at desc);

create table if not exists public.notification_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null default 'web' check (platform in ('web','android','ios')),
  enabled boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists notification_devices_user_idx
  on public.notification_devices(user_id) where enabled = true;

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid references public.notifications(id) on delete set null,
  event_type text not null,
  channel text not null check (channel in ('email','push')),
  recipient_user_id uuid references auth.users(id) on delete set null,
  recipient_email text,
  payload jsonb not null default '{}'::jsonb,
  idempotency_key text not null unique,
  status text not null default 'pending' check (status in ('pending','processing','sent','failed','skipped')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  locked_at timestamptz,
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists notification_outbox_pending_idx
  on public.notification_outbox(status, available_at, created_at)
  where status in ('pending','failed');

alter table public.notifications enable row level security;
alter table public.notification_devices enable row level security;
alter table public.notification_outbox enable row level security;

drop policy if exists "Users read their notifications" on public.notifications;
create policy "Users read their notifications"
on public.notifications for select to authenticated
using (user_id = (select auth.uid()) or exists (
  select 1 from public.user_roles ur
  where ur.user_id = (select auth.uid()) and ur.role = 'admin'
));

drop policy if exists "Users mark their notifications read" on public.notifications;
create policy "Users mark their notifications read"
on public.notifications for update to authenticated
using (user_id = (select auth.uid()) or exists (
  select 1 from public.user_roles ur
  where ur.user_id = (select auth.uid()) and ur.role = 'admin'
))
with check (user_id = (select auth.uid()) or exists (
  select 1 from public.user_roles ur
  where ur.user_id = (select auth.uid()) and ur.role = 'admin'
));

drop policy if exists "Users manage their notification devices" on public.notification_devices;
create policy "Users manage their notification devices"
on public.notification_devices for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke all on public.notification_outbox from anon, authenticated;
grant select, update on public.notifications to authenticated;
grant select, insert, update, delete on public.notification_devices to authenticated;

create or replace function private.enqueue_velmora_notification(
  p_user_id uuid,
  p_audience text,
  p_event_type text,
  p_title text,
  p_body text,
  p_href text,
  p_recipient_email text,
  p_metadata jsonb,
  p_idempotency_base text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_notification_id uuid;
begin
  insert into public.notifications(user_id,audience,event_type,title,body,href,metadata)
  values (p_user_id,p_audience,p_event_type,p_title,p_body,p_href,coalesce(p_metadata,'{}'::jsonb))
  returning id into v_notification_id;

  if coalesce(trim(p_recipient_email),'') <> '' then
    insert into public.notification_outbox(notification_id,event_type,channel,recipient_user_id,recipient_email,payload,idempotency_key)
    values (v_notification_id,p_event_type,'email',p_user_id,lower(trim(p_recipient_email)),
      jsonb_build_object('title',p_title,'body',p_body,'href',p_href,'metadata',coalesce(p_metadata,'{}'::jsonb)),
      p_idempotency_base || ':email')
    on conflict (idempotency_key) do nothing;
  end if;

  if p_user_id is not null then
    insert into public.notification_outbox(notification_id,event_type,channel,recipient_user_id,payload,idempotency_key)
    values (v_notification_id,p_event_type,'push',p_user_id,
      jsonb_build_object('title',p_title,'body',p_body,'href',p_href,'metadata',coalesce(p_metadata,'{}'::jsonb)),
      p_idempotency_base || ':push')
    on conflict (idempotency_key) do nothing;
  end if;
end;
$$;

create or replace function private.handle_velmora_order_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin record;
  v_title text;
  v_body text;
  v_event text;
  v_href text;
begin
  if tg_op = 'INSERT' then
    perform private.enqueue_velmora_notification(
      new.user_id,'customer','order_created','We received your order',
      'Your order ' || new.order_number || ' has been placed successfully.',
      '/account/orders/' || new.id::text,new.customer_email,
      jsonb_build_object('order_id',new.id,'order_number',new.order_number,'total',new.total,'currency',new.currency),
      'order:' || new.id::text || ':created'
    );

    for v_admin in
      select ur.user_id, au.email
      from public.user_roles ur
      join auth.users au on au.id = ur.user_id
      where ur.role = 'admin'
    loop
      perform private.enqueue_velmora_notification(
        v_admin.user_id,'admin','admin_new_order','New Velmora order',
        'New order ' || new.order_number || ' from ' || new.customer_name || '.',
        '/admin/orders',v_admin.email,
        jsonb_build_object('order_id',new.id,'order_number',new.order_number,'total',new.total,'currency',new.currency),
        'order:' || new.id::text || ':admin-created:' || v_admin.user_id::text
      );
    end loop;
    return new;
  end if;

  if new.payment_status is distinct from old.payment_status and new.payment_status = 'paid' then
    perform private.enqueue_velmora_notification(
      new.user_id,'customer','payment_confirmed','Payment confirmed',
      'Payment for order ' || new.order_number || ' has been confirmed.',
      '/account/orders/' || new.id::text,new.customer_email,
      jsonb_build_object('order_id',new.id,'order_number',new.order_number,'total',new.total,'currency',new.currency),
      'order:' || new.id::text || ':payment-confirmed'
    );
  end if;

  if new.status is distinct from old.status then
    v_event := 'order_status_' || new.status;
    v_title := 'Order status updated';
    v_body := 'Your order ' || new.order_number || ' is now ' || replace(new.status,'_',' ') || '.';
    v_href := '/account/orders/' || new.id::text;

    perform private.enqueue_velmora_notification(
      new.user_id,'customer',v_event,v_title,v_body,v_href,new.customer_email,
      jsonb_build_object('order_id',new.id,'order_number',new.order_number,'status',new.status),
      'order:' || new.id::text || ':status:' || new.status || ':' || new.updated_at::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists velmora_order_notifications_insert on public.orders;
create trigger velmora_order_notifications_insert
after insert on public.orders
for each row execute function private.handle_velmora_order_notifications();

drop trigger if exists velmora_order_notifications_update on public.orders;
create trigger velmora_order_notifications_update
after update of status, payment_status on public.orders
for each row execute function private.handle_velmora_order_notifications();

revoke all on function private.enqueue_velmora_notification(uuid,text,text,text,text,text,text,jsonb,text) from public, anon, authenticated;
revoke all on function private.handle_velmora_order_notifications() from public, anon, authenticated;
