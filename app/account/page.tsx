import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ChevronRight, CircleUserRound, Package, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { NotificationBell } from "@/components/notification-bell";
import { PushNotificationSettings } from "@/components/push-notification-settings";
import { ProfileForm } from "@/components/profile-form";

export const dynamic = "force-dynamic";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
const label = (value: string) => value.replaceAll("_", " ");

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ profile?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account");

  async function saveProfile(formData: FormData) {
    "use server";
    const fullName = String(formData.get("full_name") || "").trim().slice(0, 120);
    const phone = String(formData.get("phone") || "").trim().slice(0, 30);
    if (!fullName) redirect("/account?profile=missing");
    const client = await createClient();
    const { data: { user: currentUser } } = await client.auth.getUser();
    if (!currentUser) redirect("/login?next=/account");
    // UPDATE silently affected zero rows for accounts without a profiles record.
    // Upsert guarantees a row exists and persists the submitted details.
    const { error } = await client.from("profiles").upsert({
      id: currentUser.id, full_name: fullName, phone: phone || null, updated_at: new Date().toISOString(),
    }, { onConflict: "id" }).select("id").single();
    if (error) throw new Error("Unable to save your profile. Please try again.");
    revalidatePath("/account");
    redirect("/account?profile=saved");
  }

  const [{ data: profile }, { data: role }, { data: orders }] = await Promise.all([
    supabase.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle(),
    supabase.from("orders").select("id,order_number,total,status,payment_status,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(4),
  ]);
  const fullName = profile?.full_name || String(user.user_metadata?.full_name || "");
  const firstName = fullName.trim().split(/\s+/)[0] || "there";

  return (
    <main className="min-h-screen bg-[#f7f6f4] text-[#171719]">
      <header className="app-floating-header">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-7">
          <Link href="/" className="text-[27px] font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-neutral-600 sm:flex"><Link href="/" className="hover:text-[#c9142d]">Shop</Link><Link href="/account" className="text-[#c9142d]">My account</Link><Link href="/account/orders" className="hover:text-[#c9142d]">Orders</Link><Link href="/account/wishlist" className="hover:text-[#c9142d]">Wishlist</Link></nav>
          <div className="flex items-center gap-3"><NotificationBell/><form action="/auth/signout" method="post"><button className="rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-semibold text-neutral-700 hover:border-[#c9142d] hover:text-[#c9142d] sm:text-sm">Sign out</button></form></div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-7 sm:py-10">
        <section className="mb-7 overflow-hidden rounded-2xl bg-[#211d1e] px-5 py-7 text-white sm:px-8 sm:py-9">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#f3a4ad]">Your Velmora space</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Welcome back, {firstName}.</h1><p className="mt-2 max-w-xl text-sm leading-6 text-white/65">Manage your details, keep track of your purchases and stay up to date with your orders.</p></div>
            <Link href="/account/orders" className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#a80e25] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#211d1e]"><span className="relative z-10 whitespace-nowrap">View your orders</span><ChevronRight size={16} aria-hidden="true"/></Link>
          </div>
        </section>

        {params.profile === "saved" && <p role="status" className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">Your profile has been saved successfully.</p>}
        {params.profile === "missing" && <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Please enter your full name before saving.</p>}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)]">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-[#fff0f1] text-[#c9142d]"><CircleUserRound size={21}/></span><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#c9142d]">Account details</p><h2 className="mt-1 text-xl font-semibold">Your profile</h2></div></div>
            <p className="mt-3 text-sm leading-6 text-neutral-500">Keep your contact information up to date so we can serve you better.</p>
            <ProfileForm action={saveProfile} fullName={fullName} email={user.email || ""} phone={profile?.phone || ""} saved={params.profile === "saved"} />
          </section>

          <div className="space-y-6">
            <Link href="/account/partner" className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-[#c9142d]"><span><span className="block text-sm font-semibold">Become a vendor or supplier</span><span className="mt-1 block text-xs text-neutral-500">Apply using this account. No need to register again.</span></span><ChevronRight size={18} className="text-[#c9142d]"/></Link>
            <Link href="/account/wishlist" className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-[#c9142d]"><span><span className="block text-sm font-semibold">Your wishlist</span><span className="mt-1 block text-xs text-neutral-500">View products you have saved.</span></span><ChevronRight size={18} className="text-[#c9142d]"/></Link>
            <Link href="/account/returns" className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-[#c9142d]"><span><span className="block text-sm font-semibold">Returns & refunds</span><span className="mt-1 block text-xs text-neutral-500">Request help with a delivered order and track updates.</span></span><ChevronRight size={18} className="text-[#c9142d]"/></Link>
            <Link href="/account/support" className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition hover:border-[#c9142d]"><span><span className="block text-sm font-semibold">Customer support</span><span className="mt-1 block text-xs text-neutral-500">Contact Velmora and follow your support conversations.</span></span><ChevronRight size={18} className="text-[#c9142d]"/></Link>
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-neutral-100 text-neutral-700"><ShieldCheck size={19}/></span><div><h2 className="font-semibold">Stay in the loop</h2><p className="mt-0.5 text-xs text-neutral-500">Get important updates on this device.</p></div></div>
              <div className="mt-4"><PushNotificationSettings/></div>
            </section>
          </div>
        </div>

        <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-[#fff0f1] text-[#c9142d]"><Package size={21}/></span><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#c9142d]">Your purchases</p><h2 className="mt-1 text-xl font-semibold">Recent orders</h2></div></div><Link href="/account/orders" className="inline-flex items-center gap-1 text-xs font-bold text-[#c9142d]">View all orders <ChevronRight size={14}/></Link></div>
          {!orders?.length ? <div className="mt-5 rounded-xl bg-neutral-50 px-5 py-8 text-center"><Package className="mx-auto text-neutral-300" size={28}/><p className="mt-3 text-sm font-semibold">No orders yet</p><p className="mt-1 text-xs text-neutral-500">Your purchases will appear here once you place an order.</p><Link href="/#shop" className="mt-4 inline-flex rounded-lg bg-[#c9142d] px-4 py-2.5 text-xs font-bold text-white">Explore the store</Link></div> : <div className="mt-4 divide-y divide-neutral-100">{orders.map((order)=><Link key={order.id} href={"/account/orders/" + order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg py-4 transition hover:bg-neutral-50 sm:px-3"><div className="min-w-0"><p className="text-sm font-semibold">{order.order_number}</p><p className="mt-1 text-xs capitalize text-neutral-500">{label(order.status)} · Payment {label(order.payment_status)}</p><p className="mt-1 text-[11px] text-neutral-400">{new Date(order.created_at).toLocaleDateString("en-NG",{dateStyle:"medium"})}</p></div><div className="flex items-center gap-3"><strong className="text-sm">{money(Number(order.total))}</strong><ChevronRight size={16} className="text-neutral-400"/></div></Link>)}</div>}
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-3 py-7 text-[11px] text-neutral-400"><span>© {new Date().getFullYear()} Velmora. Your everyday, made better.</span><div className="flex gap-4"><Link href="/" className="hover:text-[#c9142d]">Continue shopping</Link>{role?.role === "admin" && <Link href="/admin" className="hover:text-[#c9142d]">Admin dashboard</Link>}</div></footer>
      </div>
    </main>
  );
}
