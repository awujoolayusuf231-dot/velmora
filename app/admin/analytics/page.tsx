import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ArrowLeft, ArrowUpRight, Banknote, ChartNoAxesCombined, ClipboardList, Package, RotateCcw, ShoppingBag, Wallet } from "lucide-react";

export const dynamic = "force-dynamic";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
const dayKey = (value: string) => new Date(value).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });

export default async function AdminAnalyticsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=Please%20sign%20in");
  const { data: adminRole, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (roleError || !adminRole) redirect("/account");

  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - 29);
  start.setHours(0, 0, 0, 0);
  const startIso = start.toISOString();
  const [paymentsResult, ordersResult, refundsResult, itemsResult, movementsResult] = await Promise.all([
    supabase.from("payments").select("id,order_id,amount,status,paid_at,created_at,provider").eq("status", "successful").gte("paid_at", startIso).order("paid_at", { ascending: false }).limit(10000),
    supabase.from("orders").select("id,status,payment_status,total,created_at").gte("created_at", startIso).order("created_at", { ascending: false }).limit(10000),
    supabase.from("refunds").select("id,amount,status,created_at").gte("created_at", startIso).limit(10000),
    supabase.from("order_items").select("product_name,quantity,line_total,orders!inner(payment_status,created_at)").eq("orders.payment_status", "paid").gte("orders.created_at", startIso).limit(10000),
    supabase.from("inventory_movements").select("id,movement_type,quantity_change,created_at").gte("created_at", startIso).limit(10000),
  ]);
  const failed = [paymentsResult, ordersResult, refundsResult, itemsResult, movementsResult].find((result) => result.error);
  if (failed?.error) throw new Error("Unable to load business analytics: " + failed.error.message);

  const payments = paymentsResult.data || [];
  const orders = ordersResult.data || [];
  const refunds = refundsResult.data || [];
  const items = itemsResult.data || [];
  const movements = movementsResult.data || [];
  const revenue = payments.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const refundTotal = refunds.filter((row) => ["processed", "success", "completed"].includes(String(row.status).toLowerCase())).reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const netReceipts = revenue - refundTotal;
  const paidOrders = orders.filter((row) => row.payment_status === "paid");
  const unpaidOrders = orders.filter((row) => row.payment_status !== "paid" && !["cancelled", "refunded"].includes(row.status));
  const cancelledOrders = orders.filter((row) => row.status === "cancelled").length;
  const averageOrder = paidOrders.length ? paidOrders.reduce((sum, row) => sum + Number(row.total || 0), 0) / paidOrders.length : 0;

  const days = Array.from({ length: 30 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = dayKey(date.toISOString());
    const amount = payments.filter((payment) => payment.paid_at && dayKey(payment.paid_at) === key).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    return { key, label: date.toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }), amount };
  });
  const maxDay = Math.max(1, ...days.map((day) => day.amount));
  const productMap = new Map<string, { quantity: number; sales: number }>();
  for (const item of items) {
    const name = item.product_name || "Unnamed product";
    const current = productMap.get(name) || { quantity: 0, sales: 0 };
    current.quantity += Number(item.quantity || 0);
    current.sales += Number(item.line_total || 0);
    productMap.set(name, current);
  }
  const topProducts = [...productMap.entries()].map(([name, value]) => ({ name, ...value })).sort((a, b) => b.sales - a.sales).slice(0, 8);
  const maxProductSales = Math.max(1, ...topProducts.map((product) => product.sales));
  const statusCounts = ["pending", "confirmed", "processing", "ready_for_dispatch", "shipped", "delivered", "cancelled", "refunded"].map((status) => ({ status, count: orders.filter((order) => order.status === status).length })).filter((row) => row.count > 0);
  const movementCounts = ["sale", "restock", "adjustment", "return", "damage", "correction", "cancel_restock"].map((type) => ({ type, count: movements.filter((row) => row.movement_type === type).length, units: movements.filter((row) => row.movement_type === type).reduce((sum, row) => sum + Math.abs(Number(row.quantity_change || 0)), 0) })).filter((row) => row.count > 0);
  const cards = [
    { label: "Successful receipts", value: money(revenue), note: payments.length + " successful payments", Icon: Banknote },
    { label: "Net receipts", value: money(netReceipts), note: "Receipts less processed refunds", Icon: Wallet },
    { label: "Paid orders", value: paidOrders.length.toLocaleString("en-NG"), note: "Orders marked paid", Icon: ShoppingBag },
    { label: "Average paid order", value: money(averageOrder), note: "Average total per paid order", Icon: ChartNoAxesCombined },
    { label: "Orders received", value: orders.length.toLocaleString("en-NG"), note: "Orders created in this period", Icon: ClipboardList },
    { label: "Awaiting payment", value: unpaidOrders.length.toLocaleString("en-NG"), note: "Excludes cancelled and refunded", Icon: Package },
    { label: "Processed refunds", value: money(refundTotal), note: refunds.length + " refund record(s) in period", Icon: RotateCcw },
  ];

  return <main className="min-h-screen bg-[#f7f6f5] px-4 py-7 text-[#171719] sm:px-8 lg:px-10">
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div><Link href="/admin" className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#c9142d]"><ArrowLeft size={14}/> Admin overview</Link><p className="mt-5 text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Business intelligence</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Sales & business analytics</h1><p className="mt-1 text-sm text-neutral-500">Performance from {start.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })} to {now.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })} · Africa/Lagos</p></div>
        <Link href="/admin/orders" className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold">Manage orders <ArrowUpRight size={15}/></Link>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, note, Icon }) => <article key={label} className="rounded-2xl border border-neutral-200 bg-white p-5"><div className="flex items-center justify-between gap-2"><span className="text-sm text-neutral-500">{label}</span><span className="rounded-xl bg-red-50 p-2.5 text-[#c9142d]"><Icon size={18}/></span></div><p className="mt-4 break-words text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-[11px] text-neutral-400">{note}</p></article>)}
      </section>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Daily paid sales</h2><p className="mt-1 text-xs text-neutral-500">Successful Paystack payment records · last 30 days</p></div><strong className="text-sm text-[#c9142d]">{money(revenue)}</strong></div>
        <div className="mt-6 grid h-52 grid-cols-10 items-end gap-2 sm:grid-cols-15 lg:grid-cols-30">
          {days.map((day) => <div key={day.key} className="group flex h-full min-w-0 flex-col items-center justify-end gap-2"><div title={day.label + ": " + money(day.amount)} className="w-full rounded-t-sm bg-[#c9142d] transition-opacity group-hover:opacity-70" style={{ height: day.amount ? Math.max(3, day.amount / maxDay * 100) + "%" : "2px" }}/><span className="hidden text-[9px] text-neutral-400 lg:block">{day.label.split(" ")[0]}</span></div>)}
        </div>
        <p className="mt-3 text-[10px] text-neutral-400">Empty bars indicate no successful payment recorded that day.</p>
      </section>

      <div className="mt-6 grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Top-selling products</h2><p className="mt-1 text-xs text-neutral-500">Ranked by paid order-item sales value</p>{topProducts.length ? <div className="mt-5 space-y-4">{topProducts.map((product) => <div key={product.name}><div className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium">{product.name}</span><span className="shrink-0 text-right"><strong>{money(product.sales)}</strong><span className="ml-2 text-[11px] text-neutral-400">{product.quantity} sold</span></span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-[#c9142d]" style={{ width: product.sales / maxProductSales * 100 + "%" }}/></div></div>)}</div> : <p className="mt-5 rounded-xl bg-neutral-50 p-5 text-sm text-neutral-500">No paid product sales recorded in this period.</p>}</section>

        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Order status breakdown</h2><p className="mt-1 text-xs text-neutral-500">Orders created in the selected 30-day period</p>{statusCounts.length ? <div className="mt-5 space-y-3">{statusCounts.map((row) => <div key={row.status} className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-3 text-sm last:border-0"><span className="capitalize text-neutral-600">{row.status.replaceAll("_", " ")}</span><strong className="tabular-nums">{row.count}</strong></div>)}</div> : <p className="mt-5 text-sm text-neutral-500">No orders in this period.</p>}<p className="mt-4 text-xs text-neutral-400">{cancelledOrders} cancelled order(s) in this period.</p></section>
      </div>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold">Inventory movement activity</h2><p className="mt-1 text-xs text-neutral-500">Stock ledger movements recorded in the last 30 days</p>{movementCounts.length ? <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{movementCounts.map((row) => <div key={row.type} className="rounded-xl bg-neutral-50 p-4"><p className="text-xs capitalize text-neutral-500">{row.type.replaceAll("_", " ")}</p><p className="mt-2 text-xl font-semibold">{row.count}</p><p className="mt-1 text-[11px] text-neutral-400">{row.units} unit(s) moved</p></div>)}</div> : <p className="mt-5 text-sm text-neutral-500">No inventory movements recorded in this period.</p>}</section>

      <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900"><strong>Reporting note:</strong> These figures are operational sales and payment reports, not accounting profit. Product purchase costs are not yet stored as historical order-item cost snapshots, so gross profit is intentionally not estimated from current catalogue prices.</p>
    </div>
  </main>;
}
