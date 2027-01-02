import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PartnerPortalNav } from "@/components/partner-portal-nav";
import { VendorAnalytics } from "@/components/vendor-analytics";

export const dynamic = "force-dynamic";

export default async function VendorAnalyticsPage() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/vendor/analytics");
  const [{ data: role }, { data: profile, error: profileError }] = await Promise.all([
    sb.from("user_roles").select("role").eq("user_id", user.id).eq("role", "vendor").maybeSingle(),
    sb.from("vendors").select("id,business_name,account_status,is_active").eq("user_id", user.id).maybeSingle()
  ]);
  if (!role || profileError || !profile) redirect("/account");

  let analytics: any = null;
  let analyticsError = "";
  if (profile.account_status === "approved" && profile.is_active) {
    const { data, error } = await sb.rpc("get_my_vendor_analytics");
    if (error) analyticsError = error.message;
    else analytics = data;
  }

  return <main className="min-h-screen bg-[#f7f6f5] px-4 pt-8 pb-24 text-[#171719] sm:px-8 sm:pb-8"><div className="mx-auto max-w-5xl">
    <Link href="/" className="text-2xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
    <div className="mt-4"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Vendor workspace</p><h1 className="mt-1 text-3xl font-semibold">Sales analytics</h1><p className="mt-2 text-sm text-neutral-500">{profile.business_name} · Understand your sales and store performance.</p></div>
    <PartnerPortalNav kind="vendor" active="analytics"/>
    {profile.account_status !== "approved" || !profile.is_active
      ? <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600">Sales analytics will be available after Velmora approves and activates your vendor account.</div>
      : analyticsError
        ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700">Unable to load your sales analytics: {analyticsError}</div>
        : analytics && <VendorAnalytics data={analytics}/>}
  </div></main>;
}
