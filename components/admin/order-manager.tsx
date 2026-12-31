"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { LoaderCircle, PackageCheck, Search } from "lucide-react";

type Order = {
  id: string; order_number: string; customer_name: string; customer_email: string; customer_phone: string;
  total: number; status: string; payment_status: string; delivery_fee_status?: string; delivery_partner_name?: string | null; delivery_partner_phone?: string | null; delivery_fee_quoted?: number | null; delivery_fee_note?: string | null; delivery_reference?: string | null; payment_attention_required?: boolean; payment_attention_note?: string | null; created_at: string; delivery_address: Record<string,string> | null;
  payments?: { id: string; provider: string; provider_reference: string | null; amount: number; currency: string; status: string; paid_at: string | null; created_at: string }[];
  order_items: { id: string; product_name: string; quantity: number; unit_price: number; line_total: number; variant_details: Record<string,unknown> }[];
};
const statuses = ["pending","confirmed","processing","ready_for_dispatch","dispatched","delivered","cancelled","refunded"];
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

export function OrderManager({ initialOrders }: { initialOrders: Order[] }) {
  const [orders, setOrders] = useState(initialOrders);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  async function saveDelivery(order: Order, form: HTMLFormElement) {
    setBusyId(order.id); setMessage("");
    const data = new FormData(form);
    const rawFee = String(data.get("delivery_fee") ?? "").trim();
    const fee = rawFee ? Number(rawFee) : null;
    if (fee !== null && (!Number.isFinite(fee) || fee < 0)) { setMessage("Enter a valid delivery fee."); setBusyId(""); return; }
    const status = String(data.get("delivery_status") ?? "not_quoted");
    try {
      const supabase = createClient();
      const patch = {
        delivery_fee_status: status,
        delivery_fee_quoted: fee,
        delivery_partner_name: String(data.get("partner_name") ?? "").trim() || null,
        delivery_partner_phone: String(data.get("partner_phone") ?? "").trim() || null,
        delivery_fee_note: String(data.get("delivery_note") ?? "").trim() || null,
        delivery_reference: String(data.get("delivery_reference") ?? "").trim() || null,
        delivery_updated_at: new Date().toISOString(),
      };
      const { error } = await supabase.from("orders").update(patch).eq("id", order.id);
      if (error) throw error;
      setOrders(current => current.map(item => item.id === order.id ? { ...item, ...patch } : item));
      setMessage("Delivery arrangement saved.");
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save delivery details."); }
    finally { setBusyId(""); }
  }
  async function updateStatus(id: string, status: string) {
    setBusyId(id); setMessage("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.from("orders").update({ status, updated_at: new Date().toISOString() }).eq("id", id).select("id,status").single();
      if (error) throw error;
      setOrders((current) => current.map((order) => order.id === id ? { ...order, status: data.status } : order));
      if (status === "cancelled") {
        const { data: restock, error: restockError } = await supabase.rpc("restock_velmora_cancelled_order", { p_order_id: id });
        if (restockError) {
          setMessage("Order cancelled, but stock restoration needs admin review: " + restockError.message);
        } else {
          const count = Number((restock as { movement_count?: number } | null)?.movement_count ?? 0);
          setMessage(count > 0 ? `Order cancelled. Stock restored for ${count} item line(s).` : "Order cancelled. No eligible stock deduction was found to reverse.");
        }
      } else {
        setMessage("Order status updated.");
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not update this order.");
    } finally { setBusyId(""); }
  }
  const filtered = orders.filter((order) => [order.order_number,order.customer_name,order.customer_email,order.customer_phone].join(" ").toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="relative min-w-[240px] flex-1"><Search className="absolute left-3 top-3 text-neutral-400" size={17}/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search order, customer or phone" className="h-11 w-full border border-neutral-300 bg-white pl-10 pr-3 text-sm outline-none focus:border-[#c9142d]"/></div><span className="text-xs text-neutral-500">{filtered.length} orders</span></div>
      {message && <p role="status" className="rounded-lg bg-neutral-100 px-4 py-3 text-sm text-neutral-700">{message}</p>}
      {!filtered.length ? <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center"><PackageCheck className="mx-auto text-neutral-300" size={34}/><h2 className="mt-3 font-semibold">No orders found</h2><p className="mt-1 text-sm text-neutral-500">New customer orders will appear here.</p></div> : filtered.map((order)=><article key={order.id} className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold text-[#c9142d]">{order.order_number}</p><h2 className="mt-1 text-lg font-semibold">{order.customer_name}</h2><p className="mt-1 text-xs text-neutral-500">{order.customer_email} · {order.customer_phone}</p><p className="mt-1 text-[11px] text-neutral-400">{new Date(order.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div><div className="text-right"><p className="text-lg font-semibold">{money(Number(order.total))}</p><p className="mt-1 text-xs capitalize text-neutral-500">Payment: <strong className={order.payment_status === "paid" ? "text-emerald-700" : "text-amber-700"}>{order.payment_status}</strong></p></div></div>
        {order.payment_attention_required && <div role="alert" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><strong>Payment requires manual review.</strong> {order.payment_attention_note || "Check stock and any duplicate payment before fulfilment."}</div>}
        {!!order.payments?.length && <div className="mt-4 rounded-lg bg-neutral-50 p-3"><p className="mb-2 text-xs font-semibold text-neutral-600">Paystack attempts</p>{order.payments.map((payment)=><div key={payment.id} className="flex flex-wrap justify-between gap-2 py-1 text-xs"><span className="text-neutral-600">{payment.provider_reference || "Reference pending"}</span><span className={payment.status === "successful" ? "font-semibold text-emerald-700" : "font-semibold capitalize text-neutral-700"}>{payment.status}</span></div>)}</div>}
        <div className="mt-5 border-t border-neutral-100 pt-4"><p className="mb-2 text-xs font-semibold text-neutral-500">Items</p>{order.order_items.map((item)=><div key={item.id} className="flex justify-between gap-3 py-1.5 text-sm"><span>{item.product_name}{item.variant_details?.name ? ` · ${String(item.variant_details.name)}` : ""} × {item.quantity}</span><strong>{money(Number(item.line_total))}</strong></div>)}</div>
        {order.delivery_address && order.delivery_address.type !== "digital" && <div className="mt-4 rounded-lg bg-neutral-50 p-3 text-xs leading-5 text-neutral-600"><strong className="text-neutral-800">Delivery address: </strong>{[order.delivery_address.address_line,order.delivery_address.city,order.delivery_address.state,order.delivery_address.landmark].filter(Boolean).join(", ")}</div>}
        <form onSubmit={(event)=>{event.preventDefault();void saveDelivery(order,event.currentTarget);}} className="mt-4 space-y-3 rounded-xl border border-neutral-200 bg-[#fafafa] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">Delivery management</strong><span className="text-[11px] capitalize text-neutral-500">Fee status: {(order.delivery_fee_status || "not_quoted").replaceAll("_"," ")}</span></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold">Delivery fee (₦)<input name="delivery_fee" type="number" min="0" step="1" defaultValue={order.delivery_fee_quoted ?? ""} placeholder="Enter agreed fee" className="mt-1.5 h-10 w-full border border-neutral-300 bg-white px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold">Fee status<select name="delivery_status" defaultValue={order.delivery_fee_status || "not_quoted"} className="mt-1.5 h-10 w-full border border-neutral-300 bg-white px-3 text-sm font-normal"><option value="not_quoted">Not quoted</option><option value="quoted">Quoted — awaiting customer</option><option value="accepted">Accepted</option><option value="declined">Declined</option><option value="waived">Waived / free</option></select></label>
            <label className="text-xs font-semibold">Logistics / dispatch partner<input name="partner_name" defaultValue={order.delivery_partner_name || ""} className="mt-1.5 h-10 w-full border border-neutral-300 bg-white px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold">Partner phone<input name="partner_phone" defaultValue={order.delivery_partner_phone || ""} className="mt-1.5 h-10 w-full border border-neutral-300 bg-white px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold sm:col-span-2">Dispatch reference (optional)<input name="delivery_reference" defaultValue={order.delivery_reference || ""} className="mt-1.5 h-10 w-full border border-neutral-300 bg-white px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold sm:col-span-2">Delivery notes<textarea name="delivery_note" defaultValue={order.delivery_fee_note || ""} rows={2} className="mt-1.5 w-full border border-neutral-300 bg-white p-3 text-sm font-normal"/></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[11px] text-neutral-500">Keep this fee separate from the product order total.</p><button disabled={busyId===order.id} className="bg-[#c9142d] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">Save delivery details</button></div>
        </form>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4"><span className="text-xs text-neutral-500">Delivery fee is separate and must be arranged with the delivery partner.</span><label className="flex items-center gap-2 text-xs font-semibold">Order status<select disabled={busyId===order.id} value={order.status} onChange={(e)=>void updateStatus(order.id,e.target.value)} className="h-10 border border-neutral-300 bg-white px-3 text-xs capitalize">{statuses.map((status)=><option key={status} value={status}>{status.replaceAll("_"," ")}</option>)}</select>{busyId===order.id && <LoaderCircle className="animate-spin text-[#c9142d]" size={16}/>}</label></div>
      </article>)}
    </div>
  );
}
