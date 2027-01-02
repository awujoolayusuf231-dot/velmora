import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PartnerDashboard } from "@/components/partner-dashboard";
export const dynamic="force-dynamic";
export default async function SupplierPortalPage(){
 const sb=await createClient();const{data:{user}}=await sb.auth.getUser();
 if(!user)redirect("/login?next=/supplier");
 const[{data:role},{data:profile,error}]=await Promise.all([
  sb.from("user_roles").select("role").eq("user_id",user.id).eq("role","supplier").maybeSingle(),
  sb.from("suppliers").select("id,name,contact_name,email,phone,whatsapp,address,account_status,is_active,supplier_slug,description,logo_url").eq("user_id",user.id).maybeSingle()
 ]);
 if(!role||error||!profile)redirect("/account");
 return <PartnerDashboard kind="supplier" profile={profile}/>;
}
