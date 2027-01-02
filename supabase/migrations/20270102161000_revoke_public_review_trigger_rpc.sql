-- This is a trigger-only function. Direct RPC execution is unnecessary and
-- must not be available to anonymous or authenticated API callers.
revoke all on function public.set_velmora_review_display_name() from public;
revoke all on function public.set_velmora_review_display_name() from anon;
revoke all on function public.set_velmora_review_display_name() from authenticated;
