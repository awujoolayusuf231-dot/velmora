import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Truck } from "lucide-react";
import { PayOrderButton } from "@/components/pay-order-button";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

export default async function OrderConfirmationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ payment?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const paymentNeedsRetry = query.payment === "not-started";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/order-confirmation/${id}`)}`);
  const { data: order, error } = await supabase.from("orders")
    .select("id,order_number,customer_name,subtotal,total,currency,status,payment_status,delivery_note,delivery_address,created_at,order_items(id,product_name,sku,variant_details,quantity,unit_price,line_total)")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error || !order) notFound();
  return (
    <main className="min-h-screen bg-[#faf8f7] px-5 py-10 text-[#171719]">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <section className="mt-10 rounded-2xl border border-neutral-200 bg-white p-7 sm:p-10">
          <CheckCircle2 className="text-emerald-600" size={42}/>
          <p className="mt-5 text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Order received</p>
          <h1 className="mt-2 text-3xl font-semibold">Thank you, {order.customer_name}.</h1>
          <p className="mt-2 text-sm leading-6 text-neutral-500">{order.payment_status === "paid" ? "Your payment has been confirmed and your order is recorded." : "Your order has been recorded. Complete payment securely to confirm it."}</p>
          <div className="mt-7 flex flex-wrap justify-between gap-3 border-y border-neutral-200 py-4 text-sm"><span className="text-neutral-500">Order reference</span><strong>{order.order_number}</strong></div>
          <div className="mt-5 space-y-4">{order.order_items.map((item: any)=><div key={item.id} className="flex justify-between gap-4 text-sm"><div><p className="font-semibold">{item.product_name}</p>{item.variant_details?.name && <p className="mt-1 text-xs text-neutral-500">{item.variant_details.name}</p>}<p className="mt-1 text-xs text-neutral-500">Qty: {item.quantity}</p></div><strong>{money(Number(item.line_total))}</strong></div>)}</div>
          <div className="mt-6 border-t border-neutral-200 pt-5"><div className="flex justify-between text-sm text-neutral-500"><span>Subtotal</span><span>{money(Number(order.subtotal))}</span></div><div className="mt-3 flex justify-between text-base font-semibold"><span>Order total</span><span className="text-[#c9142d]">{money(Number(order.total))}</span></div></div>
          <div className="mt-6 flex gap-3 rounded-xl bg-[#fff4f3] p-4"><Truck className="mt-0.5 shrink-0 text-[#c9142d]" size={19}/><p className="text-xs leading-5 text-neutral-700">Delivery is separate from this total. {order.delivery_note}</p></div>
          <p className="mt-5 text-xs text-neutral-500">Order status: <strong className="capitalize text-neutral-800">{order.status.replaceAll("_"," ")}</strong> · Payment: <strong className="capitalize text-neutral-800">{order.payment_status}</strong></p>
          {order.payment_status === "paid" ? <p className="mt-7 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">Payment confirmed. Thank you for shopping with Velmora.</p> : <>{paymentNeedsRetry && <p role="status" className="mt-7 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">We could not confirm whether Paystack opened or processed the payment. To protect you from a duplicate charge, do not pay again yet. Use the payment status check below first; Velmora will only allow a new attempt after Paystack confirms the previous one failed.</p>}<PayOrderButton orderId={order.id}/></>}<Link href="/" className="mt-5 inline-flex text-sm font-semibold text-neutral-600">Continue shopping</Link>
        </section>
      </div>
    </main>
  );
}
