alter table public.orders
  add column if not exists payment_attention_required boolean not null default false,
  add column if not exists payment_attention_note text;

create index if not exists payments_order_created_at_idx
  on public.payments (order_id, created_at desc);

do $$
declare
  v_definition text;
  v_old text := 'jsonb_build_object(''name'', v_variant.name, ''options'', v_variant.options, ''sku'', v_variant.sku)';
  v_new text := 'jsonb_build_object(''id'', v_variant.id, ''name'', v_variant.name, ''options'', v_variant.options, ''sku'', v_variant.sku)';
begin
  v_definition := pg_get_functiondef('public.create_velmora_order(jsonb,text,text,jsonb,text)'::regprocedure);
  if position(v_old in v_definition) > 0 then
    execute replace(v_definition, v_old, v_new);
  elsif position(v_new in v_definition) = 0 then
    raise exception 'Could not safely update the existing checkout function to retain variant IDs.';
  end if;
end;
$$;

create or replace function public.begin_velmora_payment(
  p_order_id uuid,
  p_user_id uuid,
  p_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_payment_id uuid;
begin
  if p_user_id is null or p_order_id is null or coalesce(trim(p_reference), '') = '' then
    raise exception 'Invalid payment request.' using errcode = '22023';
  end if;
  select * into v_order from public.orders
  where id = p_order_id and user_id = p_user_id for update;
  if not found then raise exception 'Order not found for this account.' using errcode = 'P0002'; end if;
  if v_order.payment_status = 'paid' then raise exception 'This order has already been paid.' using errcode = '22023'; end if;
  if v_order.status in ('cancelled', 'refunded') then raise exception 'This order cannot be paid in its current state.' using errcode = '22023'; end if;
  if v_order.total <= 0 then raise exception 'The order total must be greater than zero.' using errcode = '22023'; end if;

  update public.payments
  set status = 'failed', provider_payload = coalesce(provider_payload, '{}'::jsonb) || jsonb_build_object('superseded', true)
  where order_id = v_order.id and provider = 'paystack' and status = 'pending';

  insert into public.payments (order_id, provider, provider_reference, amount, currency, status)
  values (v_order.id, 'paystack', p_reference, v_order.total, 'NGN', 'pending')
  returning id into v_payment_id;

  update public.orders set payment_status = 'pending', updated_at = now() where id = v_order.id;
  return jsonb_build_object('payment_id', v_payment_id, 'order_id', v_order.id,
    'order_number', v_order.order_number, 'amount', v_order.total, 'currency', 'NGN', 'email', v_order.customer_email);
end;
$$;

create or replace function public.finalize_velmora_payment(
  p_reference text, p_amount_kobo bigint, p_currency text,
  p_provider_payload jsonb default '{}'::jsonb
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_order public.orders%rowtype;
  v_item record;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_variant_id uuid;
  v_active_variants integer;
  v_stock_issue boolean := false;
  v_attention_note text := null;
begin
  select * into v_payment from public.payments
  where provider = 'paystack' and provider_reference = p_reference for update;
  if not found then raise exception 'Payment reference not found.' using errcode = 'P0002'; end if;
  select * into v_order from public.orders where id = v_payment.order_id for update;
  if not found then raise exception 'The order for this payment no longer exists.' using errcode = 'P0002'; end if;

  if upper(coalesce(p_currency, '')) <> 'NGN' or upper(v_payment.currency) <> 'NGN'
    or p_amount_kobo <> round(v_payment.amount * 100)::bigint then
    raise exception 'The verified payment amount or currency does not match the order.' using errcode = '22023';
  end if;

  if v_payment.status = 'successful' and v_order.payment_status = 'paid' then
    return jsonb_build_object('paid', true, 'already_processed', true, 'order_id', v_order.id,
      'order_number', v_order.order_number, 'stock_review_required', v_order.payment_attention_required);
  end if;

  if v_order.payment_status = 'paid' then
    update public.payments set status = 'successful', paid_at = coalesce(paid_at, now()),
      provider_payload = coalesce(p_provider_payload, '{}'::jsonb) || jsonb_build_object('duplicate_successful_payment', true)
    where id = v_payment.id;
    update public.orders set payment_attention_required = true,
      payment_attention_note = 'More than one successful payment was received for this order. Review and refund any duplicate charge.',
      updated_at = now() where id = v_order.id;
    return jsonb_build_object('paid', true, 'duplicate_payment', true, 'order_id', v_order.id,
      'order_number', v_order.order_number, 'stock_review_required', true);
  end if;

  if v_order.status in ('cancelled', 'refunded') then
    v_stock_issue := true;
    v_attention_note := 'Payment was received for an order already marked cancelled or refunded. Review this order before fulfilment.';
  end if;

  for v_item in select * from public.order_items where order_id = v_order.id order by product_id nulls last, id
  loop
    if v_item.product_id is null then
      v_stock_issue := true;
      v_attention_note := coalesce(v_attention_note, 'A product in this order is no longer available in the catalogue. Review stock manually.');
      continue;
    end if;
    select * into v_product from public.products where id = v_item.product_id for update;
    if not found then
      v_stock_issue := true;
      v_attention_note := coalesce(v_attention_note, 'A product in this order is no longer available in the catalogue. Review stock manually.');
      continue;
    end if;
    if not v_product.track_inventory then continue; end if;

    v_variant_id := null;
    if nullif(v_item.variant_details->>'id', '') is not null then
      begin v_variant_id := (v_item.variant_details->>'id')::uuid;
      exception when others then v_variant_id := null;
      end;
    end if;

    if v_variant_id is not null then
      select * into v_variant from public.product_variants
      where id = v_variant_id and product_id = v_product.id for update;
      if not found or not v_variant.is_active or v_variant.stock_quantity < v_item.quantity then
        v_stock_issue := true;
        v_attention_note := coalesce(v_attention_note, 'Stock for one or more selected product options changed before payment completed. Review stock and fulfilment manually.');
      end if;
    else
      select count(*) into v_active_variants from public.product_variants
      where product_id = v_product.id and is_active = true;
      if v_active_variants > 0 or v_product.stock_quantity < v_item.quantity then
        v_stock_issue := true;
        v_attention_note := coalesce(v_attention_note, 'Stock or selected product option could not be confirmed for this order. Review stock and fulfilment manually.');
      end if;
    end if;
  end loop;

  if not v_stock_issue then
    for v_item in select * from public.order_items where order_id = v_order.id order by product_id nulls last, id
    loop
      if v_item.product_id is null then continue; end if;
      select * into v_product from public.products where id = v_item.product_id;
      if not found or not v_product.track_inventory then continue; end if;
      v_variant_id := null;
      if nullif(v_item.variant_details->>'id', '') is not null then
        v_variant_id := (v_item.variant_details->>'id')::uuid;
      end if;
      if v_variant_id is not null then
        update public.product_variants set stock_quantity = stock_quantity - v_item.quantity
        where id = v_variant_id and product_id = v_product.id;
      else
        update public.products set stock_quantity = stock_quantity - v_item.quantity, updated_at = now()
        where id = v_product.id;
      end if;
    end loop;
  end if;

  update public.payments set status = 'successful', paid_at = coalesce(paid_at, now()),
    provider_payload = coalesce(p_provider_payload, '{}'::jsonb) where id = v_payment.id;
  update public.orders set payment_status = 'paid',
    status = case when not v_stock_issue and status = 'pending' then 'confirmed' else status end,
    payment_attention_required = v_stock_issue, payment_attention_note = v_attention_note, updated_at = now()
  where id = v_order.id;

  return jsonb_build_object('paid', true, 'order_id', v_order.id, 'order_number', v_order.order_number,
    'stock_review_required', v_stock_issue, 'attention_note', v_attention_note);
end;
$$;

revoke all on function public.begin_velmora_payment(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.begin_velmora_payment(uuid,uuid,text) to service_role;
revoke all on function public.finalize_velmora_payment(text,bigint,text,jsonb) from public, anon, authenticated;
grant execute on function public.finalize_velmora_payment(text,bigint,text,jsonb) to service_role;

comment on function public.begin_velmora_payment(uuid,uuid,text)
is 'Server-only Paystack payment attempt creation. Validates order ownership and creates a pending payment attempt.';
comment on function public.finalize_velmora_payment(text,bigint,text,jsonb)
is 'Server-only, idempotent Paystack settlement. Validates amount/currency and deducts inventory once after verified success; flags stock or duplicate-payment exceptions for admin review.';
