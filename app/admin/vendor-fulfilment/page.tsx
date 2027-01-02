import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic="force-dynamic";
const money=(value:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);
const label=(value:string)=>value.replaceAll("_"," ");

export default async function AdminVendorFulfilmentPage(){
  const sb=await createClient();
  const {data:{user}}=await sb.auth.getUser();
  if(!user) redirect("/login?error=Please%20sign%20in");
  const {data:role}=await sb.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
  if(!role) redirect("/account");
  const {data,error}=await sb.from("vendor_order_fulfilments")
    .select("id,order_number,customer_name,vendor_id,status,subtotal,carrier,tracking_reference,created_at,vendors(business_name)")
    .order("created_at",{ascending:false}).limit(500);
  if(error) throw new Error("Unable to load vendor fulfilment records: "+error.message);
  const rows=data||[];
  const counts=rows.reduce((result,row)=>{result[row.status]=(result[row.status]||0)+1;return result;},{} as Record<string,number>);
  return <main className="min-h-screen bg-[#f7f6f5] px-4 py-8 text-[#171719] sm:px-8"><div className="mx-auto max-w-6xl">
    <Link href="/admin" className="text-xs font-semibold text-[#c9142d]">← Admin overview</Link>
    <p className="mt-5 text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Operations oversight</p>
    <h1 className="mt-2 text-3xl font-semibold">Vendor order fulfilment</h1>
    <p className="mt-2 text-sm text-neutral-500">Monitor vendor processing progress for paid orders. Vendors can update only their own fulfilment records.</p>
    <section className="mt-6 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">{["pending","accepted","packing","ready_for_dispatch","dispatched","delivered"].map(status=><div key={status} className="rounded-xl border border-neutral-200 bg-white p-4"><p className="text-[11px] capitalize text-neutral-500">{label(status)}</p><p className="mt-2 text-2xl font-semibold">{counts[status]||0}</p></div>)}</section>
    <section className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white"><div className="border-b border-neutral-100 px-5 py-4"><h2 className="font-semibold">Latest vendor orders</h2><p className="mt-1 text-xs text-neutral-500">{rows.length} record(s) · newest first</p></div>
    {rows.length?<div className="divide-y divide-neutral-100">{rows.map((row:any)=><article key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div className="min-w-0"><p className="text-sm font-semibold">{row.order_number} <span className="font-normal text-neutral-500">· {row.customer_name}</span></p><p className="mt-1 text-xs text-neutral-500">{row.vendors?.business_name||"Vendor"} · {new Date(row.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p>{row.carrier&&<p className="mt-1 text-[11px] text-neutral-400">{row.carrier}{row.tracking_reference?" · "+row.tracking_reference:""}</p>}</div><div className="flex items-center gap-3"><strong className="text-sm">{money(Number(row.subtotal))}</strong><span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold capitalize">{label(row.status)}</span></div></article>)}</div>:<p className="p-8 text-center text-sm text-neutral-500">No vendor fulfilment records yet. Records are created automatically when an order containing vendor products is paid.</p>}
    </section>
  </div></main>;
}
