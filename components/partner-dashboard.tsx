"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type SupplierProfile={id:string;name:string;contact_name:string|null;email:string|null;phone:string|null;whatsapp:string|null;address:string|null;account_status:string;is_active:boolean};
type VendorProfile={id:string;business_name:string;contact_name:string|null;email:string|null;phone:string|null;whatsapp:string|null;address:string|null;about:string|null;account_status:string;is_active:boolean};
type Props={kind:"supplier"|"vendor";profile:SupplierProfile|VendorProfile};

export function PartnerDashboard({kind,profile}:{kind:"supplier"|"vendor";profile:SupplierProfile|VendorProfile}) {
 const router=useRouter();
 const vendor=kind==="vendor";
 const p=profile as VendorProfile;
 const [businessName,setBusinessName]=useState(vendor?p.business_name:(profile as SupplierProfile).name);
 const [contact,setContact]=useState(profile.contact_name||"");
 const [phone,setPhone]=useState(profile.phone||"");
 const [whatsapp,setWhatsapp]=useState(profile.whatsapp||"");
 const [address,setAddress]=useState(profile.address||"");
 const [about,setAbout]=useState(vendor?p.about||"":"");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 async function save(e:React.FormEvent){e.preventDefault();if(businessName.trim().length<2){setMessage("Enter a valid business name.");return;}setBusy(true);setMessage("");try{const sb=createClient();const{error}=vendor?await sb.rpc("update_my_vendor_profile",{p_business_name:businessName.trim(),p_contact_name:contact,p_phone:phone,p_whatsapp:whatsapp,p_address:address,p_about:about}):await sb.rpc("update_my_supplier_profile",{p_name:businessName.trim(),p_contact_name:contact,p_phone:phone,p_whatsapp:whatsapp,p_address:address});if(error)throw error;setMessage("Your profile has been saved.");router.refresh();}catch(err){setMessage(err instanceof Error?err.message:"Unable to save your profile.");}finally{setBusy(false);}}
 const status=profile.account_status;
 return <main className="min-h-screen bg-[#f7f6f5] px-4 py-8 text-[#171719] sm:px-8"><div className="mx-auto max-w-4xl">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><Link href="/" className="text-2xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><p className="mt-3 text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">{vendor?"Vendor portal":"Supplier portal"}</p><h1 className="mt-1 text-3xl font-semibold">Welcome, {businessName}</h1><p className="mt-2 text-sm text-neutral-500">Manage your business contact information and account status.</p></div><form action="/auth/signout" method="post"><button className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold">Sign out</button></form></header>
  <section className="mt-7 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Account review status</h2><p className="mt-1 text-sm text-neutral-500">Velmora reviews new partner registrations before activating partner operations.</p></div><span className={status==="approved"&&profile.is_active?"rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700":status==="suspended"?"rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700":"rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"}>{status==="approved"&&profile.is_active?"Approved":status==="suspended"?"Suspended":"Pending review"}</span></div>
   {status==="pending"&&<p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">Your registration has been received. You can update your business details while Velmora reviews your application. Partner operations will become available after approval.</p>}
   {status==="suspended"&&<p className="mt-4 rounded-xl bg-red-50 p-4 text-sm leading-6 text-red-800">Your account is currently suspended. Please contact Velmora support if you need assistance.</p>}
   {vendor&&<p className="mt-4 rounded-xl bg-neutral-50 p-4 text-sm leading-6 text-neutral-600">Vendor registration is currently free. No subscription or recurring payment is required. Subscription plans may be introduced in a future phase.</p>}
  </section>
  <form onSubmit={save} className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-7"><h2 className="text-lg font-semibold">Business profile</h2><div className="mt-5 grid gap-4 sm:grid-cols-2">
   <label className="text-sm font-medium sm:col-span-2">{vendor?"Business / store name":"Supplier / company name"}<input required maxLength={160} value={businessName} onChange={e=>setBusinessName(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm"/></label>
   <label className="text-sm font-medium">Contact person<input maxLength={120} value={contact} onChange={e=>setContact(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm"/></label>
   <label className="text-sm font-medium">Phone<input maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm"/></label>
   <label className="text-sm font-medium">WhatsApp<input maxLength={30} value={whatsapp} onChange={e=>setWhatsapp(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm"/></label>
   <label className="text-sm font-medium">Email<input disabled value={profile.email||""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-500"/></label>
   <label className="text-sm font-medium sm:col-span-2">Business address<input maxLength={300} value={address} onChange={e=>setAddress(e.target.value)} className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm"/></label>
   {vendor&&<label className="text-sm font-medium sm:col-span-2">About your business<textarea maxLength={1000} rows={4} value={about} onChange={e=>setAbout(e.target.value)} className="mt-2 w-full rounded-lg border border-neutral-300 p-3 text-sm"/></label>}
  </div>
  {message&&<p role="status" className="mt-4 rounded-lg bg-neutral-50 p-3 text-sm">{message}</p>}
  <button disabled={busy} className="mt-5 rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?"Saving...":"Save business profile"}</button>
  </form>
 </div></main>;
}
