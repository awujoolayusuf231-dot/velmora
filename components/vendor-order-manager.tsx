"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type VendorItem = { order_item_id: string; product_name: string; sku: string | null; variant_details: { name?: string } | null; quantity: number; unit_price: number; line_total: number };
type Fulfilment = {
  id: string; order_id: string; order_number: string; customer_name: string; customer_phone: string | null;
  delivery_address: Record<string,string>; items: VendorItem[]; subtotal: number; payment_status: string;
  status: string; carrier: string | null; tracking_reference: string | null; vendor_note: string | null; created_at: string; updated_at: string;
};
const nextStatus: Record<string,string> = { pending:"accepted", accepted:"packing", packing:"ready_for_dispatch", ready_for_dispatch:"dispatched", dispatched:"delivered" };
const money = (value:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);
const human = (value:string) => value.replaceAll("_"," ");

export function VendorOrderManager({ initialOrders }: { initialOrders: Fulfilment[] }) {
  const [orders,setOrders] = useState(initialOrders);
  const [carrier,setCarrier] = useState<Record<string,string>>({});
  const [tracking,setTracking] = useState<Record<string,string>>({});
  const [notes,setNotes] = useState<Record<string,string>>({});
  const [busy,setBusy] = useState<string|null>(null);
  const [notice,setNotice] = useState("");
  async function advance(order:Fulfilment) {
    const status = nextStatus[order.status];
    if (!status) return;
    if (status === "dispatched" && !(carrier[order.id] || order.carrier || "").trim()) {
      setNotice("Enter the delivery carrier before dispatching " + order.order_number + "."); return;
    }
    setBusy(order.id); setNotice("");
    try {
      const sb = createClient();
      const { error } = await sb.rpc("update_my_vendor_fulfilment", {
        p_fulfilment_id: order.id,
        p_status: status,
        p_carrier: carrier[order.id] ?? order.carrier,
        p_tracking_reference: tracking[order.id] ?? order.tracking_reference,
        p_vendor_note: notes[order.id] ?? order.vendor_note
      });
      if (error) throw error;
      setOrders(current=>current.map(row=>row.id===order.id?{...row,status,carrier:carrier[order.id]||row.carrier,tracking_reference:tracking[order.id]||row.tracking_reference,vendor_note:notes[order.id]||row.vendor_note,updated_at:new Date().toISOString()}:row));
      setNotice(order.order_number + " updated to " + human(status) + ".");
    } catch (error) { setNotice(error instanceof Error?error.message:"Unable to update this order."); }
    finally { setBusy(null); }
  }
  return <section className="mt-6">
    {notice && <p role="status" className="mb-4 rounded-xl border border-neutral-200 bg-white p-3 text-sm">{notice}</p>}
    {orders.length===0 ? <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center"><p className="font-semibold">No vendor orders yet</p><p className="mt-2 text-sm text-neutral-500">Paid orders containing your products will appear here automatically.</p></div> :
    <div className="space-y-4">{orders.map(order=>{
      const next=nextStatus[order.status];
      const address=order.delivery_address||{};
      const addressText=[address.address_line,address.street,address.city,address.state,address.postal_code].filter(Boolean).join(", ");
      return <article key={order.id} className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-[#c9142d]">{order.order_number}</p><h2 className="mt-1 text-lg font-semibold">{order.customer_name}</h2><p className="mt-1 text-xs text-neutral-500">Received {new Date(order.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Payment confirmed</span></header>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-neutral-50 p-3"><span className="text-xs text-neutral-500">Your items subtotal</span><strong>{money(Number(order.subtotal))}</strong></div>
        <div className="mt-4 divide-y divide-neutral-100">{(order.items||[]).map(item=><div key={item.order_item_id} className="flex justify-between gap-3 py-3 text-sm"><div className="min-w-0"><p className="font-semibold">{item.product_name}</p>{item.variant_details?.name&&<p className="mt-1 text-xs text-neutral-500">{item.variant_details.name}</p>}<p className="mt-1 text-xs text-neutral-500">Qty {item.quantity}{item.sku?" · SKU "+item.sku:""}</p></div><strong className="shrink-0">{money(Number(item.line_total))}</strong></div>)}</div>
        <div className="mt-4 rounded-xl border border-neutral-100 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Delivery details</p><p className="mt-2 text-sm font-medium">{order.customer_name}</p>{order.customer_phone&&<p className="mt-1 text-sm text-neutral-600">{order.customer_phone}</p>}<p className="mt-1 text-sm text-neutral-600">{addressText||"Address supplied in customer order"}</p></div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-neutral-500">Fulfilment status</p><p className="mt-1 text-sm font-semibold capitalize">{human(order.status)}</p></div>{!next&&<span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Fulfilment complete</span>}</div>
        {next&&<div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold">Delivery carrier{next==="dispatched"&&<span className="text-[#c9142d]"> *</span>}<input value={carrier[order.id]??order.carrier??""} onChange={e=>setCarrier(v=>({...v,[order.id]:e.target.value}))} maxLength={120} placeholder="e.g. GIG Logistics" className="mt-1.5 h-10 w-full rounded-lg border border-neutral-300 px-3 text-sm font-normal"/></label>
          <label className="text-xs font-semibold">Tracking / dispatch reference<input value={tracking[order.id]??order.tracking_reference??""} onChange={e=>setTracking(v=>({...v,[order.id]:e.target.value}))} maxLength={180} placeholder="Optional reference" className="mt-1.5 h-10 w-full rounded-lg border border-neutral-300 px-3 text-sm font-normal"/></label>
          <label className="text-xs font-semibold sm:col-span-2">Customer-facing note (optional)<textarea value={notes[order.id]??order.vendor_note??""} onChange={e=>setNotes(v=>({...v,[order.id]:e.target.value}))} maxLength={1000} rows={2} placeholder="Add a useful update for the customer" className="mt-1.5 w-full rounded-lg border border-neutral-300 p-3 text-sm font-normal"/></label>
          <div className="sm:col-span-2 flex justify-end"><button disabled={busy===order.id} onClick={()=>advance(order)} className="rounded-lg bg-[#c9142d] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy===order.id?"Updating…":"Mark as "+human(next)}</button></div>
        </div>}
        {order.tracking_reference&&<p className="mt-3 text-xs text-neutral-500">Tracking reference: {order.tracking_reference}{order.carrier?" · "+order.carrier:""}</p>}
      </article>;
    })}</div>}
  </section>;
}
