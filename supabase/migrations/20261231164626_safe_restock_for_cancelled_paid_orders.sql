create unique index if not exists inventory_movements_cancel_restock_once
on public.inventory_movements (reference, product_id, (coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid)))
where movement_type = 'cancel_restock' and reference is not null;

create or replace function public.restock_velmora_cancelled_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_variant_id uuid;
  v_previous integer;
  v_next integer;
  v_restored integer := 0;
begin
  if auth.uid() is null or not exists (
    select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'admin'
  ) then raise exception 'Admin access required'; end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if v_order.status <> 'cancelled' then raise exception 'Only cancelled orders can be restocked'; end if;
  if v_order.payment_status not in ('paid','refunded') then
    raise exception 'Only previously paid orders can be restocked';
  end if;

  for v_item in
    select oi.* from public.order_items oi where oi.order_id = v_order.id order by oi.product_id, oi.id
  loop
    if v_item.product_id is null then continue; end if;
    v_variant_id := null;
    if nullif(v_item.variant_details->>'id','') is not null then
      begin v_variant_id := (v_item.variant_details->>'id')::uuid;
      exception when others then v_variant_id := null;
      end;
    end if;

    if not exists (
      select 1 from public.inventory_movements im
      where im.reference = v_order.order_number and im.product_id = v_item.product_id
        and im.variant_id is not distinct from v_variant_id and im.movement_type = 'sale'
    ) then continue; end if;
    if exists (
      select 1 from public.inventory_movements im
      where im.reference = v_order.order_number and im.product_id = v_item.product_id
        and im.variant_id is not distinct from v_variant_id and im.movement_type = 'cancel_restock'
    ) then continue; end if;

    if v_variant_id is not null then
      select stock_quantity into v_previous from public.product_variants
      where id = v_variant_id and product_id = v_item.product_id and is_active = true for update;
      if not found then continue; end if;
      v_next := v_previous + v_item.quantity;
      update public.product_variants set stock_quantity = v_next where id = v_variant_id;
    else
      select stock_quantity into v_previous from public.products
      where id = v_item.product_id and track_inventory = true for update;
      if not found then continue; end if;
      v_next := v_previous + v_item.quantity;
      update public.products set stock_quantity = v_next, updated_at = now() where id = v_item.product_id;
    end if;

    insert into public.inventory_movements
      (product_id,variant_id,movement_type,quantity_change,previous_quantity,new_quantity,reason,reference,created_by)
    values
      (v_item.product_id,v_variant_id,'cancel_restock',v_item.quantity,v_previous,v_next,
       'Restocked after paid order cancellation',v_order.order_number,auth.uid())
    on conflict do nothing;
    if found then v_restored := v_restored + 1; end if;
  end loop;

  return jsonb_build_object('order_id',v_order.id,'movement_count',v_restored);
end
$function$;

revoke all on function public.restock_velmora_cancelled_order(uuid) from public, anon;
grant execute on function public.restock_velmora_cancelled_order(uuid) to authenticated;
