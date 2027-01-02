import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OrderManager } from "@/components/admin/order-manager";
import { NotificationBell } from "@/components/notification-bell";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=Please%20sign%20in");
  const { data: adminRole, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (roleError || !adminRole) redirect("/account");
  const { data, error } = await supabase.from("orders")
    .select("id,order_number,customer_name,customer_email,customer_phone,total,status,payment_status,payment_attention_required,payment_attention_note,created_at,delivery_address,delivery_fee_status,delivery_partner_name,delivery_partner_phone,delivery_fee_quoted,delivery_fee_note,delivery_reference,delivery_updated_at,order_items(id,product_name,quantity,unit_price,line_total,variant_details),payments(id,provider,provider_reference,amount,currency,status,paid_at,created_at),delivery_events:order_delivery_events(id,event_type,description,customer_visible,created_at)")
    .order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error("Unable to load orders: " + error.message);
  return <main className="min-h-screen bg-[#f7f6f5] px-5 py-7 text-[#171719] sm:px-8 lg:px-10"><div className="mx-auto max-w-6xl">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><Link href="/admin" className="text-xs font-semibold text-[#c9142d]">← Admin overview</Link><h1 className="mt-2 text-3xl font-semibold">Orders</h1><p className="mt-1 text-sm text-neutral-500">Review customer orders and manage fulfilment status.</p></div><div className="flex items-center gap-3"><NotificationBell audience="admin"/><Link href="/" className="border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold">View store</Link></div></header>
    <div className="mt-8"><OrderManager initialOrders={(data || []) as never}/></div>
  </div></main>;
}
