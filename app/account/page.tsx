import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NotificationBell } from "@/components/notification-bell";
import { PushNotificationSettings } from "@/components/push-notification-settings";

export const dynamic = "force-dynamic";

const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
const statusLabel = (value: string) => value.replaceAll("_", " ");

export default async function AccountPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account");

  async function saveProfile(formData: FormData) {
    "use server";
    const fullName = String(formData.get("full_name") || "").trim().slice(0, 120);
    const phone = String(formData.get("phone") || "").trim().slice(0, 30);
    if (!fullName) return;
    const client = await createClient();
    const { data: { user: currentUser } } = await client.auth.getUser();
    if (!currentUser) redirect("/login?next=/account");
    const { error } = await client.from("profiles").update({
      full_name: fullName,
      phone: phone || null,
      updated_at: new Date().toISOString(),
    }).eq("id", currentUser.id);
    if (error) throw new Error("Unable to save your profile. Please try again.");
    revalidatePath("/account");
  }

  const [{ data: profile }, { data: role }, { data: orders }] = await Promise.all([
    supabase.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle(),
    supabase.from("orders").select("id,order_number,total,status,payment_status,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(4),
  ]);

  return (
    <main className="min-h-screen bg-[#faf8f7] px-5 py-8 text-[#171719] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4"><Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><div className="flex items-center gap-3"><NotificationBell/><Link href="/account/orders" className="text-sm font-semibold text-[#c9142d]">My orders</Link><form action="/auth/signout" method="post"><button className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold">Sign out</button></form></div></header>
        <section className="mt-10 rounded-2xl border border-neutral-200 bg-white p-7 shadow-sm sm:p-9">
          <PushNotificationSettings />
          <p className="mt-7 text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Customer account</p>
          <h1 className="mt-3 text-3xl font-semibold">Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}.</h1>
          <p className="mt-2 text-sm text-neutral-500">{user.email}</p>
          <div className="mt-8 grid gap-8 md:grid-cols-[1fr_1fr]">
            <div><h2 className="text-lg font-semibold">Your profile</h2><form action={saveProfile} className="mt-4 space-y-4">
              <label className="block text-xs font-semibold">Full name<input name="full_name" required maxLength={120} defaultValue={profile?.full_name || ""} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label>
              <label className="block text-xs font-semibold">Phone number<input name="phone" type="tel" maxLength={30} defaultValue={profile?.phone || ""} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label>
              <button className="rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white hover:bg-[#a80e25]">Save profile</button>
            </form></div>
            <div><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Recent orders</h2><Link href="/account/orders" className="text-xs font-semibold text-[#c9142d]">View all</Link></div>
              {!orders?.length ? <div className="mt-4 rounded-xl bg-neutral-50 p-5"><p className="text-sm font-medium">No orders yet</p><p className="mt-1 text-xs text-neutral-500">Your purchases will appear here.</p><Link href="/#shop" className="mt-4 inline-flex text-sm font-semibold text-[#c9142d]">Explore the store →</Link></div> :
              <div className="mt-3 divide-y divide-neutral-100">{orders.map((order)=><Link key={order.id} href={`/account/orders/${order.id}`} className="flex items-center justify-between gap-3 py-4 hover:bg-neutral-50"><div><p className="text-sm font-semibold">{order.order_number}</p><p className="mt-1 text-xs capitalize text-neutral-500">{statusLabel(order.status)} · Payment {order.payment_status}</p><p className="mt-1 text-[11px] text-neutral-400">{new Date(order.created_at).toLocaleDateString("en-NG",{dateStyle:"medium"})}</p></div><strong className="shrink-0 text-sm">{money(Number(order.total))}</strong></Link>)}</div>}
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-3 border-t border-neutral-100 pt-6"><Link href="/" className="rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white">Continue shopping</Link>{role?.role === "admin" && <Link href="/admin" className="rounded-lg border border-neutral-300 px-5 py-3 text-sm font-semibold">Open admin dashboard</Link>}</div>
        </section>
      </div>
    </main>
  );
}
