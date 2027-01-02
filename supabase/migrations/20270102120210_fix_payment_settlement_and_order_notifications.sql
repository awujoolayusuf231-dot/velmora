-- Fix payment settlement inventory ledger attribution and delay success notifications
do $$
declare v_def text;
begin
  v_def := pg_get_functiondef('public.finalize_velmora_payment(text,bigint,text,jsonb)'::regprocedure);
  v_def := replace(v_def,
    $old$(product_id, variant_id, movement_type, quantity_change, previous_quantity, new_quantity, reason, reference)$old$,
    $new$(product_id, variant_id, movement_type, quantity_change, previous_quantity, new_quantity, reason, reference, created_by)$new$);
  v_def := replace(v_def,
    $old$'Paid order stock deduction', v_order.order_number);$old$,
    $new$'Paid order stock deduction', v_order.order_number, v_order.user_id);$new$);
  if position('v_order.user_id' in v_def) = 0 then
    raise exception 'Could not safely patch inventory movement creator';
  end if;
  execute v_def;
end $$;

create or replace function private.handle_velmora_order_notifications()
returns trigger language plpgsql security definer set search_path to ''
as $function$
declare v_admin record; v_event text; v_title text; v_body text; v_href text;
begin
  if tg_op = 'INSERT' then return new; end if;
  if new.payment_status is distinct from old.payment_status and new.payment_status = 'paid' then
    perform private.enqueue_velmora_notification(
      new.user_id,'customer','payment_confirmed','Payment confirmed',
      'Payment for order ' || new.order_number || ' has been confirmed.',
      '/account/orders/' || new.id::text,new.customer_email,
      jsonb_build_object('order_id',new.id,'order_number',new.order_number,'total',new.total,'currency',new.currency),
      'order:' || new.id::text || ':payment-confirmed');
    for v_admin in select ur.user_id,au.email from public.user_roles ur join auth.users au on au.id=ur.user_id where ur.role='admin' loop
      perform private.enqueue_velmora_notification(
        v_admin.user_id,'admin','admin_new_order','New paid Velmora order',
        'Payment confirmed for order ' || new.order_number || ' from ' || new.customer_name || '.',
        '/admin/orders',v_admin.email,
        jsonb_build_object('order_id',new.id,'order_number',new.order_number,'total',new.total,'currency',new.currency),
        'order:' || new.id::text || ':admin-paid:' || v_admin.user_id::text);
    end loop;
  end if;
  if new.status is distinct from old.status then
    v_event := 'order_status_' || new.status;
    v_title := 'Order status updated';
    v_body := 'Your order ' || new.order_number || ' is now ' || replace(new.status,'_',' ') || '.';
    v_href := '/account/orders/' || new.id::text;
    perform private.enqueue_velmora_notification(
      new.user_id,'customer',v_event,v_title,v_body,v_href,new.customer_email,
      jsonb_build_object('order_id',new.id,'order_number',new.order_number,'status',new.status),
      'order:' || new.id::text || ':status:' || new.status || ':' || new.updated_at::text);
  end if;
  return new;
end;
$function$;

drop trigger if exists velmora_order_notifications_insert on public.orders;
drop trigger if exists velmora_order_notifications_update on public.orders;
create trigger velmora_order_notifications_update
after update of status,payment_status on public.orders
for each row execute function private.handle_velmora_order_notifications();
