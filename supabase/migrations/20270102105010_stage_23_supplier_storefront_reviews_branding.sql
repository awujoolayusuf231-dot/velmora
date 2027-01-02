alter table public.product_reviews add column if not exists reviewer_name text;
create or replace function public.set_velmora_review_display_name() returns trigger language plpgsql security definer set search_path='' as $function$
declare v_name text; begin select nullif(btrim(p.full_name),'') into v_name from public.profiles p where p.id=new.user_id; new.reviewer_name:=coalesce(v_name,'Verified Velmora customer'); return new; end; $function$;
drop trigger if exists set_velmora_review_display_name on public.product_reviews;
create trigger set_velmora_review_display_name before insert on public.product_reviews for each row execute function public.set_velmora_review_display_name();
update public.product_reviews r set reviewer_name=coalesce(nullif(btrim(p.full_name),''),'Verified Velmora customer') from public.profiles p where p.id=r.user_id and r.reviewer_name is null;
update public.product_reviews set reviewer_name='Verified Velmora customer' where reviewer_name is null;
create unique index if not exists suppliers_supplier_slug_uidx on public.suppliers(lower(supplier_slug)) where supplier_slug is not null and btrim(supplier_slug)<>'';
create or replace function public.update_my_supplier_storefront(p_supplier_slug text,p_description text,p_logo_url text default null) returns void language plpgsql security definer set search_path='' as $function$
declare v_user_id uuid:=auth.uid(); v_slug text:=lower(btrim(coalesce(p_supplier_slug,''))); v_logo text:=nullif(btrim(coalesce(p_logo_url,'')),'');
begin if v_user_id is null then raise exception 'Please sign in to update your supplier storefront'; end if;
if char_length(v_slug)<3 or char_length(v_slug)>60 or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Use a store URL with 3–60 letters, numbers or single hyphens between words'; end if;
if v_logo is not null and (v_logo !~* '^https://[^[:space:]]+$' or char_length(v_logo)>1000) then raise exception 'Logo URL must be a valid HTTPS image URL'; end if;
update public.suppliers set supplier_slug=v_slug,description=left(btrim(coalesce(p_description,'')),1200),logo_url=v_logo,updated_at=now() where user_id=v_user_id;
if not found then raise exception 'Supplier profile not found'; end if; end; $function$;
revoke all on function public.update_my_supplier_storefront(text,text,text) from public,anon; grant execute on function public.update_my_supplier_storefront(text,text,text) to authenticated;
create or replace function public.update_my_vendor_branding(p_logo_url text default null,p_banner_url text default null) returns void language plpgsql security definer set search_path='' as $function$
declare v_user_id uuid:=auth.uid(); v_logo text:=nullif(btrim(coalesce(p_logo_url,'')),''); v_banner text:=nullif(btrim(coalesce(p_banner_url,'')),'');
begin if v_user_id is null then raise exception 'Please sign in to update your storefront branding'; end if;
if v_logo is not null and (v_logo !~* '^https://[^[:space:]]+$' or char_length(v_logo)>1000) then raise exception 'Logo URL must be a valid HTTPS image URL'; end if;
if v_banner is not null and (v_banner !~* '^https://[^[:space:]]+$' or char_length(v_banner)>1000) then raise exception 'Banner URL must be a valid HTTPS image URL'; end if;
update public.vendors set logo_url=v_logo,banner_url=v_banner,updated_at=now() where user_id=v_user_id;
if not found then raise exception 'Vendor profile not found'; end if; end; $function$;
revoke all on function public.update_my_vendor_branding(text,text) from public,anon; grant execute on function public.update_my_vendor_branding(text,text) to authenticated;
create or replace view public.supplier_storefronts with (security_barrier=true) as select id,name,supplier_slug,description,logo_url from public.suppliers where account_status='approved' and is_active=true and supplier_slug is not null and btrim(supplier_slug)<>'';
grant select on public.supplier_storefronts to anon,authenticated;