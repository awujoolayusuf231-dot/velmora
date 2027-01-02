create or replace function public.apply_for_velmora_partner_account(
  p_account_type text,
  p_business_name text,
  p_phone text,
  p_whatsapp text default null,
  p_address text default null
) returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_type text := lower(btrim(coalesce(p_account_type, '')));
  v_business text := left(btrim(coalesce(p_business_name, '')), 160);
  v_email text;
  v_name text;
begin
  if v_user_id is null then raise exception 'Please sign in before applying for a partner account'; end if;
  if v_type not in ('vendor', 'supplier') then raise exception 'Choose vendor or supplier account type'; end if;
  if char_length(v_business) < 2 then raise exception 'Enter a valid business name'; end if;
  if exists (select 1 from public.vendors where user_id = v_user_id)
     or exists (select 1 from public.suppliers where user_id = v_user_id) then
    raise exception 'A vendor or supplier profile is already linked to this account';
  end if;
  select email into v_email from auth.users where id = v_user_id;
  select full_name into v_name from public.profiles where id = v_user_id;
  if v_type = 'vendor' then
    insert into public.vendors(user_id,business_name,contact_name,email,phone,whatsapp,address,account_status,is_active)
    values(v_user_id,v_business,v_name,v_email,nullif(left(btrim(coalesce(p_phone,'')),30),''),nullif(left(btrim(coalesce(p_whatsapp,'')),30),''),nullif(left(btrim(coalesce(p_address,'')),300),''),'pending',false);
  else
    insert into public.suppliers(user_id,name,contact_name,email,phone,whatsapp,address,account_status,is_active)
    values(v_user_id,v_business,v_name,v_email,nullif(left(btrim(coalesce(p_phone,'')),30),''),nullif(left(btrim(coalesce(p_whatsapp,'')),30),''),nullif(left(btrim(coalesce(p_address,'')),300),''),'pending',false);
  end if;
  insert into public.user_roles(user_id,role) values(v_user_id,v_type) on conflict do nothing;
  return v_type;
end;
$function$;
revoke all on function public.apply_for_velmora_partner_account(text,text,text,text,text) from public, anon;
grant execute on function public.apply_for_velmora_partner_account(text,text,text,text,text) to authenticated;
comment on function public.apply_for_velmora_partner_account(text,text,text,text,text) is 'Allows an existing authenticated customer to apply for one vendor or supplier profile without creating another login. Partner access remains pending admin approval.';
