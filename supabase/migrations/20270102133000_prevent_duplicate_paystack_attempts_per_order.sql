-- Prevent multiple chargeable Paystack sessions for one unpaid order.
-- Reuse the existing pending attempt until Paystack confirms it failed/abandoned.
create unique index if not exists payments_one_pending_paystack_attempt_per_order
  on public.payments (order_id)
  where provider = 'paystack' and status = 'pending';

create or replace function public.begin_velmora_payment(
  p_order_id uuid, p_user_id uuid, p_reference text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_payment_id uuid;
  v_payload jsonb;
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

  select * into v_payment from public.payments
  where order_id = v_order.id and provider = 'paystack' and status = 'pending'
  order by created_at desc limit 1 for update;
  if found then
    v_payload := coalesce(v_payment.provider_payload, '{}'::jsonb);
    return jsonb_build_object(
      'payment_id', v_payment.id, 'order_id', v_order.id,
      'order_number', v_order.order_number, 'amount', v_payment.amount,
      'currency', v_payment.currency, 'email', v_order.customer_email,
      'reference', v_payment.provider_reference,
      'authorization_url', v_payload->>'authorization_url',
      'access_code', v_payload->>'access_code', 'reused_existing', true
    );
  end if;

  insert into public.payments (order_id, provider, provider_reference, amount, currency, status)
  values (v_order.id, 'paystack', p_reference, v_order.total, 'NGN', 'pending')
  returning id into v_payment_id;
  update public.orders set payment_status = 'pending', updated_at = now() where id = v_order.id;
  return jsonb_build_object(
    'payment_id', v_payment_id, 'order_id', v_order.id,
    'order_number', v_order.order_number, 'amount', v_order.total,
    'currency', 'NGN', 'email', v_order.customer_email, 'reused_existing', false
  );
end;
$$;

revoke all on function public.begin_velmora_payment(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.begin_velmora_payment(uuid,uuid,text) to service_role;
comment on function public.begin_velmora_payment(uuid,uuid,text)
is 'Server-only Paystack attempt creation. Locks the order and reuses any existing pending attempt so retries cannot create a second chargeable checkout for the same order.';
