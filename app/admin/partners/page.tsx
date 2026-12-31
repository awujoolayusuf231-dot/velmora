import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PartnerAdminManager } from "@/components/admin/partner-admin-manager";
export const dynamic="force-dynamic";
export default async function AdminPartnersPage(){
 const sb=await createClient();const{data:{user}}=await sb.auth.getUser();
 if(!user)redirect("/login?next=/admin/partners");
 const{data:admin}=await sb.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(!admin)redirect("/account");
 const[{data:suppliers,error:supplierError},{data:vendors,error:vendorError}]=await Promise.all([
  sb.from("suppliers").select("id,user_id,name,contact_name,email,phone,account_status,is_active").not("user_id","is",null).order("created_at",{ascending:false}),
  sb.from("vendors").select("id,user_id,business_name,contact_name,email,phone,account_status,is_active").order("created_at",{ascending:false})
 ]);
 if(supplierError||vendorError)throw new Error("Unable to load partner applications.");
 return <PartnerAdminManager suppliers={(suppliers||[]) as never} vendors={(vendors||[]) as never}/>;
}
