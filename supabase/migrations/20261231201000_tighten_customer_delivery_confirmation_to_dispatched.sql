create or replace function public.confirm_velmora_delivery(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in to confirm delivery'; end if;
  select * into v_order from public.orders where id=p_order_id for update;
  if not found or v_order.user_id is distinct from (select auth.uid()) then
    raise exception 'Order not found';
  end if;
  if v_order.payment_status <> 'paid' then raise exception 'Only paid orders can be confirmed'; end if;
  if v_order.status='delivered' and v_order.customer_delivery_confirmed_at is not null then
    return jsonb_build_object('order_id',v_order.id,'status','delivered','already_confirmed',true);
  end if;
  if v_order.status <> 'dispatched' then
    raise exception 'Delivery can only be confirmed after dispatch';
  end if;
  update public.orders
  set status='delivered',customer_delivery_confirmed_at=now(),
      customer_delivery_confirmed_by=(select auth.uid()),updated_at=now()
  where id=v_order.id;
  insert into public.order_delivery_events(order_id,event_type,description,customer_visible,created_by)
  values(v_order.id,'delivered','Customer confirmed that the order was received.',true,(select auth.uid()));
  return jsonb_build_object('order_id',v_order.id,'status','delivered','already_confirmed',false);
end;
$function$;
revoke all on function public.confirm_velmora_delivery(uuid) from public, anon;
grant execute on function public.confirm_velmora_delivery(uuid) to authenticated;