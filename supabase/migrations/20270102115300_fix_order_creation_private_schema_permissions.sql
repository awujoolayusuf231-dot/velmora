-- Keep order creation behind the authenticated public RPC while allowing its
-- SECURITY DEFINER wrapper to invoke the private implementation safely.
-- The internal function independently validates auth.uid() and all order inputs.

alter function public.create_velmora_order(jsonb, text, text, jsonb, text)
  security definer;

alter function public.create_velmora_order(jsonb, text, text, jsonb, text)
  set search_path = '';
