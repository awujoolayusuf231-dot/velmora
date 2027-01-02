import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PartnerPortalNav } from "@/components/partner-portal-nav";
import { VendorOrderManager } from "@/components/vendor-order-manager";
import { NotificationBell } from "@/components/notification-bell";

export const dynamic="force-dynamic";

export default async function VendorOrdersPage(){
  const sb=await createClient();
  const {data:{user}}=await sb.auth.getUser();
  if(!user) redirect("/login?next=/vendor/orders");
  const [{data:role},{data:profile,error:profileError}]=await Promise.all([
    sb.from("user_roles").select("role").eq("user_id",user.id).eq("role","vendor").maybeSingle(),
    sb.from("vendors").select("id,business_name,account_status,is_active").eq("user_id",user.id).maybeSingle()
  ]);
  if(!role||profileError||!profile) redirect("/account");
  const {data,error}=await sb.from("vendor_order_fulfilments")
    .select("id,order_id,order_number,customer_name,customer_phone,delivery_address,items,subtotal,payment_status,status,carrier,tracking_reference,vendor_note,created_at,updated_at")
    .eq("vendor_id",profile.id).order("created_at",{ascending:false}).limit(300);
  if(error) throw new Error("Unable to load vendor orders: "+error.message);
  return <main className="min-h-screen bg-[#f7f6f5] px-4 pt-8 pb-24 text-[#171719] sm:px-8 sm:pb-8"><div className="mx-auto max-w-5xl">
    <div className="flex items-center justify-between"><Link href="/" className="text-2xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><NotificationBell audience="vendor"/></div>
    <div className="mt-4"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Vendor workspace</p><h1 className="mt-1 text-3xl font-semibold">Orders & fulfilment</h1><p className="mt-2 text-sm text-neutral-500">{profile.business_name} · View and process paid orders containing your products.</p></div>
    <PartnerPortalNav kind="vendor" active="orders"/>
    {profile.account_status==="approved"&&profile.is_active
      ? <VendorOrderManager initialOrders={(data||[]) as never}/>
      : <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600">Order fulfilment will be available after Velmora approves and activates your vendor account.</div>}
  </div></main>;
}
