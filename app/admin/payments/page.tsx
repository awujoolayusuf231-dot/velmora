import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PaymentLedger } from "@/components/admin/payment-ledger";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=Please%20sign%20in");
  const { data: adminRole, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (roleError || !adminRole) redirect("/account");
  const { data: payments, error } = await supabase.from("payments").select("id,order_id,provider,provider_reference,amount,currency,status,paid_at,created_at").order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error("Unable to load payment records: " + error.message);
  const { data: refunds, error: refundsError } = await supabase.from("refunds").select("id,payment_id,order_id,refund_reference,amount,currency,status,customer_note,merchant_note,provider_refund_id,created_at,processed_at").order("created_at", { ascending: false }).limit(500);
  if (refundsError) throw new Error("Unable to load refund records: " + refundsError.message);
  const orderIds = [...new Set((payments || []).map((p) => p.order_id).filter(Boolean))];
  const { data: orders, error: ordersError } = orderIds.length ? await supabase.from("orders").select("id,order_number,customer_name,customer_email").in("id", orderIds) : { data: [], error: null };
  if (ordersError) throw new Error("Unable to load related orders: " + ordersError.message);
  const orderMap = new Map((orders || []).map((order) => [order.id, order]));
  const rows = (payments || []).map((payment) => ({ ...payment, order: orderMap.get(payment.order_id) || null }));
  return <main className="min-h-screen bg-[#f7f6f5] px-5 py-7 text-[#171719] sm:px-8 lg:px-10"><div className="mx-auto max-w-7xl">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><Link href="/admin" className="text-xs font-semibold text-[#c9142d]">← Admin overview</Link><h1 className="mt-2 text-3xl font-semibold">Payments & refunds</h1><p className="mt-1 text-sm text-neutral-500">Transaction ledger, payment references and refund status.</p></div><Link href="/admin/orders" className="border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold">View orders</Link></header>
    <div className="mt-8"><PaymentLedger initialPayments={rows as never} initialRefunds={(refunds || []) as never}/></div>
  </div></main>;
}
