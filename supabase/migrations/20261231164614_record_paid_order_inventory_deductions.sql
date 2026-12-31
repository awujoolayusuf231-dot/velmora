do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('public.finalize_velmora_payment(text,bigint,text,jsonb)'::regprocedure) into v_def;
  v_old := '  v_attention_note text := null;';
  v_new := v_old || E'\n  v_previous integer;\n  v_next integer;';
  if position(v_old in v_def)=0 then raise exception 'Could not locate payment function declaration'; end if;
  v_def := replace(v_def,v_old,v_new);
  v_old := '        update public.product_variants
        set stock_quantity = stock_quantity - v_item.quantity
        where id = v_variant_id and product_id = v_product.id;';
  v_new := '        update public.product_variants
        set stock_quantity = stock_quantity - v_item.quantity
        where id = v_variant_id and product_id = v_product.id
        returning stock_quantity into v_next;
        v_previous := v_next + v_item.quantity;
        insert into public.inventory_movements
          (product_id, variant_id, movement_type, quantity_change, previous_quantity, new_quantity, reason, reference)
        values
          (v_product.id, v_variant_id, ''sale'', -v_item.quantity, v_previous, v_next,
           ''Paid order stock deduction'', v_order.order_number);';
  if position(v_old in v_def)=0 then raise exception 'Could not locate variant deduction block'; end if;
  v_def := replace(v_def,v_old,v_new);
  v_old := '        update public.products
        set stock_quantity = stock_quantity - v_item.quantity,
            updated_at = now()
        where id = v_product.id;';
  v_new := '        update public.products
        set stock_quantity = stock_quantity - v_item.quantity,
            updated_at = now()
        where id = v_product.id
        returning stock_quantity into v_next;
        v_previous := v_next + v_item.quantity;
        insert into public.inventory_movements
          (product_id, variant_id, movement_type, quantity_change, previous_quantity, new_quantity, reason, reference)
        values
          (v_product.id, null, ''sale'', -v_item.quantity, v_previous, v_next,
           ''Paid order stock deduction'', v_order.order_number);';
  if position(v_old in v_def)=0 then raise exception 'Could not locate product deduction block'; end if;
  v_def := replace(v_def,v_old,v_new);
  execute v_def;
end
$migration$;

create unique index if not exists inventory_movements_order_sale_once
on public.inventory_movements (reference, product_id, (coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid)))
where movement_type = 'sale' and reference is not null;
