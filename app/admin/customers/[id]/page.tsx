import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const money = (v:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(v);

export default async function AdminCustomerDetailPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login?next=/admin/customers");
  const {data:admin}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
  if(!admin) redirect("/account");
  const [{data:profile},{data:orders},{data:reviews,error}] = await Promise.all([
    supabase.from("profiles").select("id,full_name,phone").eq("id",id).maybeSingle(),
    supabase.from("orders").select("id,order_number,customer_email,total,status,payment_status,created_at,order_items(product_name,quantity)").eq("user_id",id).order("created_at",{ascending:false}).limit(100),
    supabase.from("product_reviews").select("id,rating,review_text,status,created_at,products(name,slug)").eq("user_id",id).order("created_at",{ascending:false}).limit(200)
  ]);
  if(!profile && !orders?.length && !reviews?.length) notFound();
  if(error) throw new Error("Unable to load customer reviews.");
  const email=orders?.find(o=>o.customer_email)?.customer_email;
  return <main className="min-h-screen bg-[#f7f6f5] px-5 py-8 text-[#171719] sm:px-8 lg:px-10"><div className="mx-auto max-w-5xl">
    <Link href="/admin/customers" className="text-xs font-semibold text-[#c9142d]">← All customers</Link>
    <header className="mt-4 rounded-2xl border border-neutral-200 bg-white p-6"><p className="text-xs font-bold uppercase tracking-wider text-[#c9142d]">Customer profile</p><h1 className="mt-2 text-3xl font-semibold">{profile?.full_name || "Velmora customer"}</h1><p className="mt-2 text-sm text-neutral-500">{email || "Email not available"}{profile?.phone ? ` · ${profile.phone}` : ""}</p><p className="mt-3 text-xs text-neutral-400">Customer ID: {id}</p></header>
    <section className="mt-7"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Order history</h2><span className="text-xs text-neutral-500">{orders?.length || 0} orders</span></div>
    <div className="mt-3 space-y-3">{orders?.length ? orders.map(o=><article key={o.id} className="rounded-xl border border-neutral-200 bg-white p-4"><div className="flex flex-wrap justify-between gap-2"><strong>{o.order_number}</strong><span className="text-xs capitalize text-neutral-500">{o.status} · {o.payment_status}</span></div><p className="mt-2 text-xs text-neutral-500">{new Date(o.created_at).toLocaleDateString("en-NG",{dateStyle:"medium"})} · {money(Number(o.total))}</p><p className="mt-2 text-xs text-neutral-600">{o.order_items?.map(i=>`${i.product_name} × ${i.quantity}`).join(" · ")}</p><Link href={`/admin/orders?order=${o.id}`} className="mt-3 inline-block text-xs font-semibold text-[#c9142d]">Open order →</Link></article>) : <p className="rounded-xl bg-white p-5 text-sm text-neutral-500">No orders found.</p>}</div></section>
    <section className="mt-8"><div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Submitted product reviews</h2><Link href="/admin/reviews" className="text-xs font-semibold text-[#c9142d]">Open moderation queue →</Link></div>
    <div className="mt-3 space-y-3">{reviews?.length ? reviews.map(r=><article key={r.id} className="rounded-xl border border-neutral-200 bg-white p-5"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">{r.products?.[0]?.name || "Product removed"}</strong><span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${r.status==="approved"?"bg-emerald-50 text-emerald-700":r.status==="rejected"?"bg-red-50 text-red-700":"bg-amber-50 text-amber-700"}`}>{r.status}</span></div><p className="mt-2 text-xs font-semibold text-[#c9142d]">{r.rating}/5 stars</p><p className="mt-3 whitespace-pre-line text-sm leading-6 text-neutral-700">{r.review_text}</p><p className="mt-3 text-[10px] text-neutral-400">{new Date(r.created_at).toLocaleDateString("en-NG",{dateStyle:"medium"})}</p><Link href="/admin/reviews" className="mt-3 inline-block text-xs font-semibold text-[#c9142d]">Moderate reviews →</Link></article>) : <p className="rounded-xl bg-white p-5 text-sm text-neutral-500">This customer has not submitted any reviews.</p>}</div></section>
  </div></main>;
}
