-- Reject repeated product/variant lines and invalid negative catalogue prices.
-- Replaces the authenticated checkout RPC while retaining its narrow execution grant.

create or replace function public.create_velmora_order(
  p_items jsonb, p_customer_name text, p_customer_phone text,
  p_delivery_address jsonb, p_customer_note text default null
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := auth.jwt() ->> 'email';
  v_order_id uuid;
  v_order_number text;
  v_subtotal numeric(12,2) := 0;
  v_item jsonb;
  v_line jsonb;
  v_order_lines jsonb := '[]'::jsonb;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_variant_id uuid;
  v_quantity integer;
  v_unit_price numeric(12,2);
  v_variant_details jsonb;
  v_has_physical boolean := false;
  v_variant_count integer;
begin
  if v_user_id is null then raise exception 'Please sign in before placing an order.' using errcode = '28000'; end if;
  if coalesce(trim(v_email), '') = '' then raise exception 'Your account needs an email address before checkout.' using errcode = '22023'; end if;
  if coalesce(trim(p_customer_name), '') = '' or length(trim(p_customer_name)) > 140 then raise exception 'Enter a valid customer name.' using errcode = '22023'; end if;
  if coalesce(trim(p_customer_phone), '') !~ '^[+0-9][0-9 ()-]{6,24}$' then raise exception 'Enter a valid phone number.' using errcode = '22023'; end if;
  if coalesce(jsonb_typeof(p_items), '') <> 'array' then raise exception 'Your bag is invalid.' using errcode = '22023'; end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then raise exception 'Your bag must contain between 1 and 50 different items.' using errcode = '22023'; end if;
  if (select count(*) from jsonb_array_elements(p_items)) <>
     (select count(distinct (value->>'product_id', coalesce(nullif(value->>'variant_id',''),''))) from jsonb_array_elements(p_items)) then
    raise exception 'Your bag contains duplicate product options. Refresh your bag and try again.' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_variant_id := null;
    v_variant := null;
    if coalesce(v_item->>'product_id', '') = '' then raise exception 'A product in your bag is invalid.' using errcode = '22023'; end if;
    begin
      v_quantity := (v_item->>'quantity')::integer;
      if nullif(v_item->>'variant_id', '') is not null then v_variant_id := (v_item->>'variant_id')::uuid; end if;
    exception when others then raise exception 'A product quantity or option is invalid.' using errcode = '22023';
    end;
    if v_quantity < 1 or v_quantity > 50 then raise exception 'Each product quantity must be between 1 and 50.' using errcode = '22023'; end if;

    select * into v_product from public.products
    where id = (v_item->>'product_id')::uuid and is_published = true for update;
    if not found then raise exception 'A product in your bag is no longer available.' using errcode = '22023'; end if;

    select count(*) into v_variant_count from public.product_variants
    where product_id = v_product.id and is_active = true;
    if v_variant_count > 0 and v_variant_id is null then raise exception 'Choose an option for % before checkout.', v_product.name using errcode = '22023'; end if;

    v_variant_details := '{}'::jsonb;
    v_unit_price := v_product.price;
    if v_variant_id is not null then
      select * into v_variant from public.product_variants
      where id = v_variant_id and product_id = v_product.id and is_active = true for update;
      if not found then raise exception 'A selected product option is no longer available.' using errcode = '22023'; end if;
      v_unit_price := coalesce(v_variant.price, v_product.price);
      v_variant_details := jsonb_build_object('name', v_variant.name, 'options', v_variant.options, 'sku', v_variant.sku);
      if v_product.track_inventory and v_variant.stock_quantity < v_quantity then raise exception 'Not enough stock for % (%).', v_product.name, v_variant.name using errcode = '22023'; end if;
    elsif v_product.track_inventory and v_product.stock_quantity < v_quantity then
      raise exception 'Not enough stock for %.', v_product.name using errcode = '22023';
    end if;
    if v_unit_price < 0 then raise exception 'This product has an invalid price and cannot be ordered.' using errcode = '22023'; end if;

    if v_product.product_type = 'physical' then v_has_physical := true; end if;
    v_order_lines := v_order_lines || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id, 'product_name', v_product.name,
      'sku', coalesce(v_variant.sku, v_product.sku), 'variant_details', v_variant_details,
      'quantity', v_quantity, 'unit_price', v_unit_price
    ));
    v_subtotal := v_subtotal + (v_unit_price * v_quantity);
  end loop;

  if v_has_physical and (
    coalesce(jsonb_typeof(p_delivery_address), '') <> 'object'
    or coalesce(trim(p_delivery_address->>'address_line'), '') = ''
    or coalesce(trim(p_delivery_address->>'city'), '') = ''
    or coalesce(trim(p_delivery_address->>'state'), '') = ''
  ) then raise exception 'Enter your street address, city and state for delivery.' using errcode = '22023'; end if;

  v_order_number := 'VLM-' || to_char(clock_timestamp(), 'YYMMDDHH24MISS') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  insert into public.orders (
    order_number,user_id,customer_name,customer_email,customer_phone,delivery_address,
    status,payment_status,subtotal,discount_total,total,currency,delivery_fee,delivery_note,customer_note
  ) values (
    v_order_number,v_user_id,trim(p_customer_name),lower(trim(v_email)),trim(p_customer_phone),
    case when v_has_physical then p_delivery_address else jsonb_build_object('type','digital','note','No physical delivery required') end,
    'pending','unpaid',v_subtotal,0,v_subtotal,'NGN',0,
    'Delivery fee is separate and will be communicated by the delivery partner.',
    nullif(trim(coalesce(p_customer_note,'')),'')
  ) returning id into v_order_id;

  for v_line in select value from jsonb_array_elements(v_order_lines)
  loop
    insert into public.order_items(order_id,product_id,product_name,sku,variant_details,quantity,unit_price,line_total)
    values (
      v_order_id,(v_line->>'product_id')::uuid,v_line->>'product_name',v_line->>'sku',
      coalesce(v_line->'variant_details','{}'::jsonb),(v_line->>'quantity')::integer,
      (v_line->>'unit_price')::numeric,(v_line->>'unit_price')::numeric * (v_line->>'quantity')::integer
    );
  end loop;

  return jsonb_build_object('id',v_order_id,'order_number',v_order_number,'subtotal',v_subtotal,
    'total',v_subtotal,'currency','NGN','status','pending','payment_status','unpaid');
end;
$$;

revoke all on function public.create_velmora_order(jsonb,text,text,jsonb,text) from public;
revoke all on function public.create_velmora_order(jsonb,text,text,jsonb,text) from anon;
grant execute on function public.create_velmora_order(jsonb,text,text,jsonb,text) to authenticated;

comment on function public.create_velmora_order(jsonb,text,text,jsonb,text)
is 'Authenticated Velmora checkout. Server-calculates prices, validates stock and delivery details, rejects duplicate lines, and creates an unpaid order. Inventory is decremented only after payment verification.';
