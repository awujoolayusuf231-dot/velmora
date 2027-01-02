import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PartnerDashboard } from "@/components/partner-dashboard";
export const dynamic="force-dynamic";
export default async function VendorPortalPage(){
 const sb=await createClient();const{data:{user}}=await sb.auth.getUser();
 if(!user)redirect("/login?next=/vendor");
 const[{data:role},{data:profile,error}]=await Promise.all([
  sb.from("user_roles").select("role").eq("user_id",user.id).eq("role","vendor").maybeSingle(),
  sb.from("vendors").select("id,business_name,contact_name,email,phone,whatsapp,address,about,store_slug,store_description,store_notice,logo_url,banner_url,account_status,is_active").eq("user_id",user.id).maybeSingle()
 ]);
 if(!role||error||!profile)redirect("/account");
 return <PartnerDashboard kind="vendor" profile={profile}/>;
}
