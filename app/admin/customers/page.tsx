import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/customers");
  const { data: admin } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (!admin) redirect("/account");

  const [{ data: profiles, error: profileError }, { data: orders }, { data: reviews }] = await Promise.all([
    supabase.from("profiles").select("id,full_name,phone").order("full_name").limit(500),
    supabase.from("orders").select("user_id,customer_email,created_at,total,status").order("created_at", { ascending: false }).limit(1000),
    supabase.from("product_reviews").select("user_id,status").limit(2000),
  ]);
  if (profileError) throw new Error("Unable to load customers.");
  const ids = new Set([...(profiles || []).map(p => p.id), ...(orders || []).map(o => o.user_id).filter(Boolean)]);
  const customers = [...ids].map(id => {
    const profile = profiles?.find(p => p.id === id);
    const customerOrders = (orders || []).filter(o => o.user_id === id);
    const customerReviews = (reviews || []).filter(r => r.user_id === id);
    return { id, name: profile?.full_name || "Velmora customer", phone: profile?.phone, email: customerOrders.find(o => o.customer_email)?.customer_email, orders: customerOrders.length, reviews: customerReviews.length, pending: customerReviews.filter(r => r.status === "pending").length, latest: customerOrders[0]?.created_at };
  }).sort((a,b) => (b.latest || "").localeCompare(a.latest || ""));
  return <main className="min-h-screen bg-[#f7f6f5] px-5 py-8 text-[#171719] sm:px-8 lg:px-10"><div className="mx-auto max-w-6xl">
    <Link href="/admin" className="text-xs font-semibold text-[#c9142d]">← Admin overview</Link><h1 className="mt-3 text-3xl font-semibold">Customers</h1><p className="mt-1 text-sm text-neutral-500">Open a customer to inspect their orders and review history.</p>
    <div className="mt-7 overflow-hidden rounded-2xl border border-neutral-200 bg-white"><div className="grid grid-cols-[1.3fr_1fr_.5fr_.6fr] gap-3 border-b border-neutral-100 bg-neutral-50 px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-neutral-500"><span>Customer</span><span>Contact</span><span>Orders</span><span>Reviews</span></div>
    {customers.length ? customers.map(c=><Link key={c.id} href={`/admin/customers/${c.id}`} className="grid grid-cols-[1.3fr_1fr_.5fr_.6fr] items-center gap-3 border-b border-neutral-100 px-5 py-4 text-sm transition hover:bg-red-50/40"><span className="min-w-0"><strong className="block truncate">{c.name}</strong><small className="block truncate text-neutral-400">{c.id.slice(0,8)}</small></span><span className="min-w-0 truncate text-xs text-neutral-500">{c.email || c.phone || "—"}</span><span>{c.orders}</span><span><strong>{c.reviews}</strong>{c.pending>0 && <small className="ml-1 text-amber-700">({c.pending} pending)</small>}</span></Link>) : <p className="p-8 text-center text-sm text-neutral-500">No customer records found.</p>}
    </div></div></main>;
}
