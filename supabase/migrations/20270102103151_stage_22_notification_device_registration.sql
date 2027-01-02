create or replace function public.register_velmora_notification_device(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_device_id uuid;
  v_token text := btrim(coalesce(p_token, ''));
begin
  if v_user_id is null then raise exception 'Sign in before registering this device'; end if;
  if char_length(v_token) < 20 or char_length(v_token) > 4096 then raise exception 'The browser returned an invalid notification token'; end if;
  insert into public.notification_devices(user_id, token, platform, enabled, last_seen_at)
  values(v_user_id, v_token, 'web', true, now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = 'web', enabled = true, last_seen_at = now()
  returning id into v_device_id;
  return v_device_id;
end;
$function$;
revoke all on function public.register_velmora_notification_device(text) from public, anon;
grant execute on function public.register_velmora_notification_device(text) to authenticated;
comment on function public.register_velmora_notification_device(text) is 'Registers or reassigns the current browser FCM token to the signed-in user. Token reassignment supports account switching on shared browsers.';