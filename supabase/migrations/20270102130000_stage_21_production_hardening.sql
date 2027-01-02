-- Stage 21: production security hardening.
-- These zero-argument SECURITY DEFINER routines are trigger handlers, not API RPCs.
-- PostgreSQL invokes trigger functions through their attached triggers; API roles
-- do not need EXECUTE permission to keep those triggers operational.

revoke all on function public.create_vendor_fulfilments_for_paid_order()
  from public, anon, authenticated;
revoke all on function public.notify_return_request_changes()
  from public, anon, authenticated;
revoke all on function public.notify_vendor_of_paid_order()
  from public, anon, authenticated;
revoke all on function public.retry_vendor_fulfilment_after_order_item()
  from public, anon, authenticated;

comment on function public.create_vendor_fulfilments_for_paid_order() is
'Internal trigger handler. Direct API execution is revoked; the orders trigger creates vendor fulfilment records after payment.';
comment on function public.notify_return_request_changes() is
'Internal trigger handler. Direct API execution is revoked; return request triggers send notifications.';
comment on function public.notify_vendor_of_paid_order() is
'Internal trigger handler. Direct API execution is revoked; vendor fulfilment insert triggers send vendor notifications.';
comment on function public.retry_vendor_fulfilment_after_order_item() is
'Internal trigger handler. Direct API execution is revoked; the order item trigger reconciles paid vendor fulfilments.';
