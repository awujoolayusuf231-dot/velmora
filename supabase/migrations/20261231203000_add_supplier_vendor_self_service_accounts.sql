-- Stage 11 extension: self-service supplier and vendor accounts.
alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check
  check (role = any (array['admin'::text,'customer'::text,'supplier'::text,'vendor'::text]));
alter table public.suppliers
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists account_status text not null default 'approved'
    check (account_status in ('pending','approved','suspended'));
create unique index if not exists suppliers_user_id_unique on public.suppliers(user_id) where user_id is not null;

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  business_name text not null check (char_length(btrim(business_name)) between 2 and 160),
  contact_name text,
  email text,
  phone text,
  whatsapp text,
  address text,
  about text,
  account_status text not null default 'pending' check (account_status in ('pending','approved','suspended')),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists vendors_status_created_idx on public.vendors(account_status,created_at desc);
alter table public.vendors enable row level security;
drop policy if exists vendors_admin_all on public.vendors;
create policy vendors_admin_all on public.vendors for all to authenticated
using (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'))
with check (exists(select 1 from public.user_roles r where r.user_id=(select auth.uid()) and r.role='admin'));
drop policy if exists vendors_owner_read on public.vendors;
create policy vendors_owner_read on public.vendors for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists suppliers_owner_read on public.suppliers;
create policy suppliers_owner_read on public.suppliers for select to authenticated using (user_id=(select auth.uid()));
grant select,insert,update,delete on public.vendors to authenticated;
grant select on public.suppliers to authenticated;

create or replace function public.handle_new_velmora_partner_signup()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare
  v_type text;
  v_name text;
  v_business text;
  v_phone text;
  v_whatsapp text;
  v_address text;
begin
  v_type:=lower(coalesce(new.raw_user_meta_data->>'account_type','customer'));
  v_name:=nullif(btrim(coalesce(new.raw_user_meta_data->>'full_name','')),'');
  v_business:=nullif(btrim(coalesce(new.raw_user_meta_data->>'business_name','')),'');
  v_phone:=nullif(btrim(coalesce(new.raw_user_meta_data->>'phone','')),'');
  v_whatsapp:=nullif(btrim(coalesce(new.raw_user_meta_data->>'whatsapp','')),'');
  v_address:=nullif(btrim(coalesce(new.raw_user_meta_data->>'address','')),'');
  insert into public.profiles(id,full_name,phone,updated_at)
  values(new.id,v_name,v_phone,now())
  on conflict(id) do update set full_name=coalesce(excluded.full_name,public.profiles.full_name),
    phone=coalesce(excluded.phone,public.profiles.phone),updated_at=now();
  if v_type='supplier' then
    if v_business is null then raise exception 'Supplier business name is required'; end if;
    insert into public.user_roles(user_id,role) values(new.id,'supplier') on conflict do nothing;
    insert into public.suppliers(user_id,name,contact_name,email,phone,whatsapp,address,is_active,account_status)
    values(new.id,v_business,v_name,new.email,v_phone,v_whatsapp,v_address,false,'pending')
    on conflict(user_id) where user_id is not null do nothing;
  elsif v_type='vendor' then
    if v_business is null then raise exception 'Vendor business name is required'; end if;
    insert into public.user_roles(user_id,role) values(new.id,'vendor') on conflict do nothing;
    insert into public.vendors(user_id,business_name,contact_name,email,phone,whatsapp,address,is_active,account_status)
    values(new.id,v_business,v_name,new.email,v_phone,v_whatsapp,v_address,false,'pending')
    on conflict(user_id) do nothing;
  end if;
  return new;
end;
$function$;
drop trigger if exists on_auth_user_created_velmora_partner on auth.users;
create trigger on_auth_user_created_velmora_partner after insert on auth.users
for each row execute function public.handle_new_velmora_partner_signup();
revoke all on function public.handle_new_velmora_partner_signup() from public,anon,authenticated;

create or replace function public.update_my_supplier_profile(p_name text,p_contact_name text,p_phone text,p_whatsapp text,p_address text)
returns void language plpgsql security definer set search_path=''
as $function$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.suppliers set name=left(btrim(p_name),160),
    contact_name=nullif(left(btrim(coalesce(p_contact_name,'')),120),''),
    phone=nullif(left(btrim(coalesce(p_phone,'')),30),''),
    whatsapp=nullif(left(btrim(coalesce(p_whatsapp,'')),30),''),
    address=nullif(left(btrim(coalesce(p_address,'')),300),''),
    updated_at=now() where user_id=(select auth.uid());
  if not found then raise exception 'Supplier account not found'; end if;
end;
$function$;
revoke all on function public.update_my_supplier_profile(text,text,text,text,text) from public,anon;
grant execute on function public.update_my_supplier_profile(text,text,text,text,text) to authenticated;

create or replace function public.update_my_vendor_profile(p_business_name text,p_contact_name text,p_phone text,p_whatsapp text,p_address text,p_about text)
returns void language plpgsql security definer set search_path=''
as $function$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.vendors set business_name=left(btrim(p_business_name),160),
    contact_name=nullif(left(btrim(coalesce(p_contact_name,'')),120),''),
    phone=nullif(left(btrim(coalesce(p_phone,'')),30),''),
    whatsapp=nullif(left(btrim(coalesce(p_whatsapp,'')),30),''),
    address=nullif(left(btrim(coalesce(p_address,'')),300),''),
    about=nullif(left(btrim(coalesce(p_about,'')),1000),''),
    updated_at=now() where user_id=(select auth.uid());
  if not found then raise exception 'Vendor account not found'; end if;
end;
$function$;
revoke all on function public.update_my_vendor_profile(text,text,text,text,text,text) from public,anon;
grant execute on function public.update_my_vendor_profile(text,text,text,text,text,text) to authenticated;
comment on table public.vendors is 'Vendor accounts. Registration is free; subscription billing is intentionally not enabled in this phase.';
comment on column public.suppliers.account_status is 'Supplier self-registration requires admin approval before operational activation.';
