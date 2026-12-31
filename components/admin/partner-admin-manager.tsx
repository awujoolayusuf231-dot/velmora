"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
type Partner={id:string;user_id:string;name:string;contact_name:string|null;email:string|null;phone:string|null;account_status:string;is_active:boolean};
type Vendor={id:string;user_id:string;business_name:string;contact_name:string|null;email:string|null;phone:string|null;account_status:string;is_active:boolean};
export function PartnerAdminManager({suppliers,vendors}:{suppliers:Partner[];vendors:Vendor[]}){
 const router=useRouter();const[busy,setBusy]=useState("");const[notice,setNotice]=useState("");
 async function update(kind:"supplier"|"vendor",id:string,status:"approved"|"suspended"|"pending"){
  setBusy(id);setNotice("");
  try{const sb=createClient();const table=kind==="supplier"?"suppliers":"vendors";
   const{error}=await sb.from(table).update({account_status:status,is_active:status==="approved",updated_at:new Date().toISOString()}).eq("id",id);
   if(error)throw error;setNotice((kind==="supplier"?"Supplier":"Vendor")+" account "+status+".");router.refresh();
  }catch(e){setNotice(e instanceof Error?e.message:"Unable to update partner account.");}finally{setBusy("");}
 }
 function statusLabel(p:{account_status:string;is_active:boolean}){return p.account_status==="approved"&&p.is_active?"Active":p.account_status==="suspended"?"Suspended":"Pending review";}
 return <main className="min-h-screen bg-[#f7f6f5] px-4 py-8 text-[#171719] sm:px-8"><div className="mx-auto max-w-6xl">
  <Link href="/admin" className="text-sm font-semibold text-[#c9142d]">← Admin dashboard</Link>
  <header className="mt-4"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Partner administration</p><h1 className="mt-2 text-3xl font-semibold">Supplier & vendor accounts</h1><p className="mt-2 text-sm text-neutral-500">Review registrations, approve accounts and suspend access when necessary. Vendor accounts are free in this phase.</p></header>
  {notice&&<p role="status" className="mt-5 rounded-xl border border-neutral-200 bg-white p-4 text-sm">{notice}</p>}
  <section className="mt-7 rounded-2xl border border-neutral-200 bg-white p-5"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Supplier applications</h2><span className="rounded-full bg-neutral-100 px-3 py-1 text-xs">{suppliers.length}</span></div>
   {suppliers.length?<div className="mt-4 divide-y divide-neutral-100">{suppliers.map(p=><article key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4"><div className="min-w-0"><p className="font-semibold">{p.name}</p><p className="mt-1 text-xs text-neutral-500">{[p.contact_name,p.email,p.phone].filter(Boolean).join(" · ")}</p><p className="mt-1 text-[11px] text-neutral-400">Account: {statusLabel(p)}</p></div><div className="flex flex-wrap gap-2">{p.account_status!=="approved"&&<button disabled={busy===p.id} onClick={()=>void update("supplier",p.id,"approved")} className="rounded-lg bg-[#c9142d] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Approve</button>}{p.account_status!=="suspended"&&<button disabled={busy===p.id} onClick={()=>void update("supplier",p.id,"suspended")} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-semibold disabled:opacity-50">Suspend</button>}{p.account_status==="suspended"&&<button disabled={busy===p.id} onClick={()=>void update("supplier",p.id,"approved")} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-semibold disabled:opacity-50">Reactivate</button>}</div></article>)}</div>:<p className="mt-4 rounded-xl bg-neutral-50 p-6 text-center text-sm text-neutral-500">No self-registered supplier accounts yet.</p>}
  </section>
  <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Vendor applications</h2><span className="rounded-full bg-neutral-100 px-3 py-1 text-xs">{vendors.length}</span></div>
   {vendors.length?<div className="mt-4 divide-y divide-neutral-100">{vendors.map(p=><article key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4"><div className="min-w-0"><p className="font-semibold">{p.business_name}</p><p className="mt-1 text-xs text-neutral-500">{[p.contact_name,p.email,p.phone].filter(Boolean).join(" · ")}</p><p className="mt-1 text-[11px] text-neutral-400">Account: {statusLabel(p)} · Free registration</p></div><div className="flex flex-wrap gap-2">{p.account_status!=="approved"&&<button disabled={busy===p.id} onClick={()=>void update("vendor",p.id,"approved")} className="rounded-lg bg-[#c9142d] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Approve</button>}{p.account_status!=="suspended"&&<button disabled={busy===p.id} onClick={()=>void update("vendor",p.id,"suspended")} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-semibold disabled:opacity-50">Suspend</button>}{p.account_status==="suspended"&&<button disabled={busy===p.id} onClick={()=>void update("vendor",p.id,"approved")} className="rounded-lg border border-neutral-300 px-3 py-2 text-xs font-semibold disabled:opacity-50">Reactivate</button>}</div></article>)}</div>:<p className="mt-4 rounded-xl bg-neutral-50 p-6 text-center text-sm text-neutral-500">No vendor applications yet.</p>}
  </section>
 </div></main>;
}
