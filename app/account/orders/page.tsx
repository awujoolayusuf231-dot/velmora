import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
const label = (value: string) => value.replaceAll("_", " ");

export default async function CustomerOrdersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account/orders");
  const { data: orders, error } = await supabase.from("orders")
    .select("id,order_number,total,status,payment_status,created_at,order_items(id)")
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error("Unable to load your orders. Please refresh and try again.");
  return (
    <main className="min-h-screen bg-[#faf8f7] px-5 py-8 text-[#171719] sm:px-8"><div className="mx-auto max-w-4xl">
      <header className="flex items-center justify-between"><Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><Link href="/account" className="text-sm font-semibold text-[#c9142d]">← My account</Link></header>
      <div className="mt-10"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Your purchases</p><h1 className="mt-2 text-3xl font-semibold">Order history</h1><p className="mt-2 text-sm text-neutral-500">View your orders, payment status and latest fulfilment updates.</p></div>
      {!orders?.length ? <section className="mt-7 rounded-2xl border border-neutral-200 bg-white p-10 text-center"><h2 className="text-xl font-semibold">No orders yet</h2><p className="mt-2 text-sm text-neutral-500">When you place an order, it will appear here.</p><Link href="/#shop" className="mt-5 inline-flex rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white">Start shopping</Link></section> :
      <div className="mt-7 space-y-3">{orders.map((order)=><Link key={order.id} href={`/account/orders/${order.id}`} className="block rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-[#c9142d]/40 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold text-[#c9142d]">{order.order_number}</p><p className="mt-2 text-sm font-semibold">{new Date(order.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p><p className="mt-1 text-xs capitalize text-neutral-500">{label(order.status)} · {order.order_items.length} item(s)</p></div><div className="text-right"><p className="font-semibold">{money(Number(order.total))}</p><p className={`mt-1 text-xs font-semibold capitalize ${order.payment_status === "paid" ? "text-emerald-700" : "text-amber-700"}`}>{label(order.payment_status)}</p><span className="mt-2 inline-block text-xs font-semibold text-[#c9142d]">View details →</span></div></div></Link>)}</div>}
    </div></main>
  );
}
