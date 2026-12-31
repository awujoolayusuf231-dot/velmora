create table if not exists private.velmora_inventory_alert_state (
  item_key text primary key,
  alert_band text not null check (alert_band in ('healthy','low','out')),
  transition_no bigint not null default 0,
  updated_at timestamptz not null default now()
);

revoke all on table private.velmora_inventory_alert_state from public, anon, authenticated;

create or replace function private.evaluate_velmora_inventory_alert(
  p_item_key text, p_product_id uuid, p_variant_id uuid,
  p_product_name text, p_variant_name text, p_sku text,
  p_old_qty integer, p_new_qty integer
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_old_band text;
  v_new_band text;
  v_transition bigint;
  v_event text;
  v_title text;
  v_body text;
  v_admin record;
begin
  if p_new_qty is null or p_old_qty is null then return; end if;
  v_old_band := case when p_old_qty = 0 then 'out' when p_old_qty <= 5 then 'low' else 'healthy' end;
  v_new_band := case when p_new_qty = 0 then 'out' when p_new_qty <= 5 then 'low' else 'healthy' end;

  insert into private.velmora_inventory_alert_state(item_key, alert_band, transition_no)
  values (p_item_key, v_old_band, 0) on conflict (item_key) do nothing;

  select s.alert_band, s.transition_no into v_old_band, v_transition
  from private.velmora_inventory_alert_state s where s.item_key = p_item_key for update;

  if v_old_band = v_new_band then return; end if;
  v_transition := v_transition + 1;
  update private.velmora_inventory_alert_state
  set alert_band = v_new_band, transition_no = v_transition, updated_at = now()
  where item_key = p_item_key;

  if v_new_band = 'healthy' then return; end if;
  v_event := case when v_new_band = 'out' then 'inventory_out_of_stock' else 'inventory_low_stock' end;
  v_title := case when v_new_band = 'out' then 'Product out of stock' else 'Low stock alert' end;
  v_body := coalesce(p_product_name, 'Product')
    || case when coalesce(p_variant_name, '') <> '' then ' (' || p_variant_name || ')' else '' end
    || ' has ' || p_new_qty::text || ' unit(s) remaining.'
    || case when coalesce(p_sku, '') <> '' then ' SKU: ' || p_sku || '.' else '' end;

  for v_admin in
    select ur.user_id, au.email from public.user_roles ur
    left join auth.users au on au.id = ur.user_id where ur.role = 'admin'
  loop
    perform private.enqueue_velmora_notification(
      v_admin.user_id, 'admin', v_event, v_title, v_body, '/admin/inventory',
      v_admin.email,
      jsonb_build_object('product_id',p_product_id,'variant_id',p_variant_id,
        'product_name',p_product_name,'variant_name',p_variant_name,'sku',p_sku,
        'stock_quantity',p_new_qty,'threshold',5),
      'inventory:' || p_item_key || ':' || v_event || ':' || v_transition::text
    );
  end loop;
end;
$$;

create or replace function private.handle_velmora_product_stock_alert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.track_inventory is distinct from true then return new; end if;
  if exists (select 1 from public.product_variants pv
    where pv.product_id = new.id and pv.is_active = true) then return new; end if;
  perform private.evaluate_velmora_inventory_alert(
    'product:' || new.id::text,new.id,null,new.name,null,new.sku,
    old.stock_quantity,new.stock_quantity
  );
  return new;
end;
$$;

create or replace function private.handle_velmora_variant_stock_alert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_product public.products%rowtype;
begin
  select * into v_product from public.products where id = new.product_id;
  if not found or v_product.track_inventory is distinct from true
     or new.is_active is distinct from true then return new; end if;
  perform private.evaluate_velmora_inventory_alert(
    'variant:' || new.id::text,new.product_id,new.id,v_product.name,new.name,
    coalesce(new.sku,v_product.sku),old.stock_quantity,new.stock_quantity
  );
  return new;
end;
$$;

drop trigger if exists velmora_product_stock_alert on public.products;
create trigger velmora_product_stock_alert
after update of stock_quantity on public.products for each row
when (old.stock_quantity is distinct from new.stock_quantity)
execute function private.handle_velmora_product_stock_alert();

drop trigger if exists velmora_variant_stock_alert on public.product_variants;
create trigger velmora_variant_stock_alert
after update of stock_quantity on public.product_variants for each row
when (old.stock_quantity is distinct from new.stock_quantity)
execute function private.handle_velmora_variant_stock_alert();

revoke all on function private.evaluate_velmora_inventory_alert(text,uuid,uuid,text,text,text,integer,integer) from public, anon, authenticated;
revoke all on function private.handle_velmora_product_stock_alert() from public, anon, authenticated;
revoke all on function private.handle_velmora_variant_stock_alert() from public, anon, authenticated;
