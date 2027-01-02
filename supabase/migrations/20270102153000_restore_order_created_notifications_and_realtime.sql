create or replace function private.handle_velmora_order_notifications()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_admin record;
  v_event text;
  v_title text;
  v_body text;
  v_href text;
begin
  if tg_op = 'INSERT' then
    perform private.enqueue_velmora_notification(
      new.user_id, 'customer', 'order_created', 'We received your order',
      'Your order ' || new.order_number || ' has been placed successfully.',
      '/account/orders/' || new.id::text, new.customer_email,
      jsonb_build_object('order_id', new.id, 'order_number', new.order_number, 'total', new.total, 'currency', new.currency),
      'order:' || new.id::text || ':created'
    );

    for v_admin in
      select ur.user_id, au.email
      from public.user_roles ur
      join auth.users au on au.id = ur.user_id
      where ur.role = 'admin'
    loop
      perform private.enqueue_velmora_notification(
        v_admin.user_id, 'admin', 'admin_order_created', 'New Velmora order',
        'New order ' || new.order_number || ' from ' || new.customer_name || '.',
        '/admin/orders', v_admin.email,
        jsonb_build_object('order_id', new.id, 'order_number', new.order_number, 'total', new.total, 'currency', new.currency, 'payment_status', new.payment_status),
        'order:' || new.id::text || ':admin-created:' || v_admin.user_id::text
      );
    end loop;
    return new;
  end if;

  if new.payment_status is distinct from old.payment_status and new.payment_status = 'paid' then
    perform private.enqueue_velmora_notification(
      new.user_id, 'customer', 'payment_confirmed', 'Payment confirmed',
      'Payment for order ' || new.order_number || ' has been confirmed.',
      '/account/orders/' || new.id::text, new.customer_email,
      jsonb_build_object('order_id', new.id, 'order_number', new.order_number, 'total', new.total, 'currency', new.currency),
      'order:' || new.id::text || ':payment-confirmed'
    );

    for v_admin in
      select ur.user_id, au.email
      from public.user_roles ur
      join auth.users au on au.id = ur.user_id
      where ur.role = 'admin'
    loop
      perform private.enqueue_velmora_notification(
        v_admin.user_id, 'admin', 'admin_paid_order', 'Payment received for a new order',
        'Payment confirmed for order ' || new.order_number || ' from ' || new.customer_name || '.',
        '/admin/orders', v_admin.email,
        jsonb_build_object('order_id', new.id, 'order_number', new.order_number, 'total', new.total, 'currency', new.currency),
        'order:' || new.id::text || ':admin-paid:' || v_admin.user_id::text
      );
    end loop;
  end if;

  if new.status is distinct from old.status then
    v_event := 'order_status_' || new.status;
    v_title := 'Order status updated';
    v_body := 'Your order ' || new.order_number || ' is now ' || replace(new.status, '_', ' ') || '.';
    v_href := '/account/orders/' || new.id::text;
    perform private.enqueue_velmora_notification(
      new.user_id, 'customer', v_event, v_title, v_body, v_href, new.customer_email,
      jsonb_build_object('order_id', new.id, 'order_number', new.order_number, 'status', new.status),
      'order:' || new.id::text || ':status:' || new.status || ':' || new.updated_at::text
    );
  end if;

  return new;
end;
$function$;

drop trigger if exists velmora_order_notifications_insert on public.orders;
create trigger velmora_order_notifications_insert
after insert on public.orders
for each row execute function private.handle_velmora_order_notifications();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'notifications'
     ) then
    execute 'alter publication supabase_realtime add table public.notifications';
  end if;
end
$$;
