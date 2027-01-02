import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PartnerApplicationForm } from "@/components/partner-application-form";

export const dynamic = "force-dynamic";

export default async function PartnerApplicationPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account/partner");
  const [{ data: vendor }, { data: supplier }] = await Promise.all([
    supabase.from("vendors").select("account_status,is_active").eq("user_id", user.id).maybeSingle(),
    supabase.from("suppliers").select("account_status,is_active").eq("user_id", user.id).maybeSingle(),
  ]);
  if (vendor) redirect("/vendor");
  if (supplier) redirect("/supplier");
  return <main className="min-h-screen bg-[#f7f6f5] px-4 py-8 text-[#171719] sm:px-8"><div className="mx-auto max-w-xl">
    <Link href="/account" className="text-sm font-semibold text-[#c9142d]">← Back to my account</Link>
    <div className="mt-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-8">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-[#c9142d]">Velmora partner programme</p>
      <h1 className="mt-2 text-2xl font-semibold">Apply as a vendor or supplier</h1>
      <p className="mt-2 text-sm leading-6 text-neutral-500">Use your existing customer login. Your application will be reviewed before partner tools are activated.</p>
      <PartnerApplicationForm />
    </div>
  </div></main>;
}
