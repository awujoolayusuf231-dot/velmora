import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Package } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { NotificationBell } from "@/components/notification-bell";

export const dynamic = "force-dynamic";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
const label = (value: string) => value.replaceAll("_", " ");

export default async function CustomerOrdersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account/orders");
  const { data: orders, error } = await supabase.from("orders").select("id,order_number,total,status,payment_status,created_at,order_items(id)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error("Unable to load your orders. Please refresh and try again.");
  return (
    <main className="min-h-screen bg-[#f7f6f4] text-[#171719]">
      <header className="sticky top-0 z-50 border-b border-neutral-200/80 bg-white/95 shadow-sm backdrop-blur"><div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-7">
        <Link href="/" className="text-[27px] font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <nav className="hidden items-center gap-7 text-sm font-medium text-neutral-600 sm:flex"><Link href="/" className="hover:text-[#c9142d]">Shop</Link><Link href="/account" className="hover:text-[#c9142d]">My account</Link><span className="text-[#c9142d]">Orders</span></nav>
        <div className="flex items-center gap-3"><NotificationBell/><Link href="/account" className="rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-semibold text-neutral-700 hover:border-[#c9142d] hover:text-[#c9142d] sm:text-sm">My account</Link></div>
      </div></header>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-7 sm:py-10">
        <div className="mb-7"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Your purchases</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Order history</h1><p className="mt-2 max-w-xl text-sm leading-6 text-neutral-500">A clear view of your purchases, payment status and fulfilment updates.</p></div>
        {!orders?.length ? <section className="rounded-2xl border border-neutral-200 bg-white px-5 py-12 text-center shadow-sm"><Package className="mx-auto text-neutral-300" size={32}/><h2 className="mt-4 text-xl font-semibold">No orders yet</h2><p className="mt-2 text-sm text-neutral-500">When you place an order, it will appear here.</p><Link href="/#shop" className="mt-5 inline-flex rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white">Start shopping</Link></section> :
        <div className="space-y-3">{orders.map((order)=><Link key={order.id} href={"/account/orders/" + order.id} className="group block rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#c9142d]/40 hover:shadow-md sm:p-6"><div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#fff0f1] text-[#c9142d]"><Package size={18}/></span><div className="min-w-0"><p className="text-xs font-bold text-[#c9142d]">{order.order_number}</p><p className="mt-1.5 text-sm font-semibold">{new Date(order.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p><p className="mt-1 text-xs capitalize text-neutral-500">{label(order.status)} · {order.order_items.length} item(s)</p></div></div>
          <div className="flex w-full items-center justify-between gap-3 border-t border-neutral-100 pt-3 sm:w-auto sm:justify-end sm:border-0 sm:pt-0"><div className="sm:text-right"><p className="font-semibold">{money(Number(order.total))}</p><p className={"mt-1 text-xs font-semibold capitalize " + (order.payment_status === "paid" ? "text-emerald-700" : "text-amber-700")}>{label(order.payment_status)}</p></div><ChevronRight size={18} className="text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-[#c9142d]"/></div>
        </div></Link>)}</div>}
        <Link href="/account" className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#c9142d]">← Back to your account</Link>
      </div>
    </main>
  );
}
