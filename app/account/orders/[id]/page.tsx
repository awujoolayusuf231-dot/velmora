import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Circle, Package, Truck } from "lucide-react";
import { PayOrderButton } from "@/components/pay-order-button";
import { ProductReviewForm } from "@/components/product-review-form";
import { NotificationBell } from "@/components/notification-bell";
import { CustomerDeliveryConfirmation } from "@/components/customer-delivery-confirmation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
const steps = ["pending","confirmed","processing","ready_for_dispatch","dispatched","delivered"];
const label = (value: string) => value.replaceAll("_", " ");

export default async function CustomerOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/account/orders/${id}`)}`);
  const { data: order, error } = await supabase.from("orders")
    .select("id,order_number,customer_name,subtotal,total,currency,status,payment_status,delivery_note,delivery_address,delivery_fee_status,delivery_partner_name,delivery_partner_phone,delivery_fee_quoted,delivery_fee_note,delivery_reference,created_at,updated_at,order_items(id,product_id,product_name,sku,variant_details,quantity,unit_price,line_total)")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error || !order) notFound();
  const { data: deliveryEvents } = await supabase.from("order_delivery_events")
    .select("id,event_type,description,created_at").eq("order_id", id).eq("customer_visible", true)
    .order("created_at", { ascending: true });
  const { data: vendorFulfilments } = await supabase.from("vendor_order_fulfilments")
    .select("id,status,carrier,tracking_reference,vendor_note,updated_at")
    .eq("order_id", id).order("created_at", { ascending: true });
  const currentStep = steps.indexOf(order.status);
  const exceptional = order.status === "cancelled" || order.status === "refunded";
  return (
    <main className="min-h-screen bg-[#f7f6f4] text-[#171719]">
      <header className="app-floating-header"><div className="mx-auto flex h-[68px] max-w-5xl items-center justify-between gap-4 px-4 sm:px-7"><Link href="/" className="text-[27px] font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><div className="flex items-center gap-3"><NotificationBell/><Link href="/account/orders" className="text-xs font-semibold text-[#c9142d] sm:text-sm">Order history</Link></div></div></header>
      <div className="mx-auto max-w-3xl px-4 py-7 sm:px-7 sm:py-9">
      <section className="mt-9 rounded-2xl border border-neutral-200 bg-white p-6 sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Order details</p><h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{order.order_number}</h1><p className="mt-2 text-xs text-neutral-500">Placed {new Date(order.created_at).toLocaleString("en-NG",{dateStyle:"long",timeStyle:"short"})}</p>
        <div className="mt-7 rounded-xl bg-neutral-50 p-5"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><Package className="text-[#c9142d]" size={21}/><div><p className="text-sm font-semibold">Order status</p><p className="mt-1 text-xs capitalize text-neutral-500">{label(order.status)}</p></div></div><span className="rounded-full bg-white px-3 py-1 text-xs font-semibold capitalize">{label(order.status)}</span></div>
          {exceptional ? <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm capitalize text-red-800">This order is {label(order.status)}. Please contact Velmora if you need assistance.</p> :
          <ol className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">{steps.map((step,index)=>{const done=currentStep >= index;return <li key={step} className="flex items-start gap-2"><span className={done ? "text-emerald-600" : "text-neutral-300"}>{done ? <CheckCircle2 size={18}/> : <Circle size={18}/>}</span><span className={`text-xs capitalize ${done ? "font-semibold text-neutral-800" : "text-neutral-400"}`}>{label(step)}</span></li>})}</ol>}
          <p className="mt-4 text-[11px] leading-5 text-neutral-500">This page shows the latest status recorded by Velmora. It is not live GPS courier tracking.</p>
        </div>
        {!!deliveryEvents?.length && <section className="mt-5 rounded-xl border border-neutral-200 bg-white p-4"><h2 className="text-sm font-semibold">Delivery updates</h2><ol className="mt-3 space-y-3">{deliveryEvents.map((event)=><li key={event.id} className="flex gap-3"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#c9142d]"/><div><p className="text-xs font-semibold capitalize">{label(event.event_type)}</p><p className="mt-0.5 text-xs leading-5 text-neutral-600">{event.description}</p><p className="mt-1 text-[10px] text-neutral-400">{new Date(event.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div></li>)}</ol></section>}
        {!!vendorFulfilments?.length && <section className="mt-5 rounded-xl border border-neutral-200 bg-white p-4"><h2 className="text-sm font-semibold">Vendor fulfilment updates</h2><div className="mt-3 space-y-3">{vendorFulfilments.map((fulfilment)=><div key={fulfilment.id} className="rounded-lg bg-neutral-50 p-3"><p className="text-xs font-semibold capitalize">{label(fulfilment.status)}</p>{fulfilment.carrier&&<p className="mt-1 text-xs text-neutral-600">Carrier: {fulfilment.carrier}</p>}{fulfilment.tracking_reference&&<p className="mt-1 text-xs text-neutral-600">Tracking reference: {fulfilment.tracking_reference}</p>}{fulfilment.vendor_note&&<p className="mt-2 text-xs leading-5 text-neutral-600">{fulfilment.vendor_note}</p>}<p className="mt-2 text-[10px] text-neutral-400">Updated {new Date(fulfilment.updated_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div>)}</div></section>}
        <div className="mt-6 flex items-center justify-between gap-3 border-b border-neutral-100 pb-4"><h2 className="font-semibold">Items in this order</h2><span className="text-xs text-neutral-500">{order.order_items.length} item(s)</span></div>
        <div className="divide-y divide-neutral-100">{order.order_items.map((item)=><div key={item.id} className="flex justify-between gap-4 py-4 text-sm"><div><p className="font-semibold">{item.product_name}</p>{item.variant_details?.name && <p className="mt-1 text-xs text-neutral-500">{String(item.variant_details.name)}</p>}<p className="mt-1 text-xs text-neutral-500">Qty: {item.quantity}</p></div><strong className="shrink-0">{money(Number(item.line_total))}</strong></div>)}</div>
        <div className="mt-5 space-y-3 border-t border-neutral-100 pt-5 text-sm"><div className="flex justify-between text-neutral-500"><span>Subtotal</span><span>{money(Number(order.subtotal))}</span></div><div className="flex justify-between font-semibold"><span>Order total</span><span className="text-[#c9142d]">{money(Number(order.total))}</span></div><div className="flex justify-between"><span className="text-neutral-500">Payment status</span><strong className={`capitalize ${order.payment_status === "paid" ? "text-emerald-700" : "text-amber-700"}`}>{label(order.payment_status)}</strong></div></div>
        <div className="mt-6 flex gap-3 rounded-xl bg-[#fff4f3] p-4"><Truck className="mt-0.5 shrink-0 text-[#c9142d]" size={19}/><div className="text-xs leading-5 text-neutral-700"><p>Delivery fee is separate from your order total. {order.delivery_note} {order.delivery_address?.address_line ? `Delivery address: ${[order.delivery_address.address_line,order.delivery_address.city,order.delivery_address.state].filter(Boolean).join(", ")}.` : " "}</p><p className="mt-2 font-semibold capitalize">Delivery arrangement: {(order.delivery_fee_status || "not_quoted").replaceAll("_"," ")}</p>{order.delivery_fee_quoted != null && <p>Quoted delivery fee: {money(Number(order.delivery_fee_quoted))}</p>}{order.delivery_partner_name && <p>Dispatch partner: {order.delivery_partner_name}{order.delivery_partner_phone ? ` · ${order.delivery_partner_phone}` : ""}</p>}{order.delivery_reference && <p>Dispatch reference: {order.delivery_reference}</p>}{order.delivery_fee_note && <p className="mt-1">{order.delivery_fee_note}</p>}</div></div>
        {order.payment_status !== "paid" && order.status !== "cancelled" && <div className="mt-6"><PayOrderButton orderId={order.id}/></div>}
        {order.payment_status === "paid" && order.status === "dispatched" && <CustomerDeliveryConfirmation orderId={order.id}/>}
        {order.status === "delivered" && order.payment_status === "paid" && <section className="mt-7 border-t border-neutral-100 pt-6"><h2 className="font-semibold">Leave a product review</h2><p className="mt-1 text-xs leading-5 text-neutral-500">Reviews are available after successful delivery and payment. Your feedback is checked before it appears publicly.</p><div className="mt-3 space-y-3">{order.order_items.filter((item) => item.product_id).map((item) => <div key={item.id} className="rounded-xl border border-neutral-200 p-4"><p className="text-sm font-semibold">{item.product_name}</p><ProductReviewForm productId={item.product_id!} orderId={order.id} orderItemId={item.id} userId={user.id}/></div>)}</div></section>}
        {order.status === "delivered" && order.payment_status === "paid" && <Link href="/account/returns" className="mt-6 inline-flex rounded-lg border border-[#c9142d]/30 bg-[#fff7f7] px-4 py-3 text-sm font-semibold text-[#c9142d]">Need a return or refund?</Link>}
        <Link href="/account/support" className="mt-4 inline-flex rounded-lg border border-neutral-200 px-4 py-3 text-sm font-semibold text-neutral-700">Contact customer support about this order</Link>
        <Link href="/account/orders" className="mt-6 ml-3 inline-flex text-sm font-semibold text-[#c9142d]">Back to all orders</Link>
      </section>
    </div></main>
  );
}
