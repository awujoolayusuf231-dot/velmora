import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Boxes, ClipboardList, FolderTree, Users, ArrowUpRight, ShieldCheck } from "lucide-react";
import { NotificationBell } from "@/components/notification-bell";
import { PushNotificationSettings } from "@/components/push-notification-settings";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=Please%20sign%20in");

  const { data: adminRole, error: roleError } = await supabase
    .from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();

  if (roleError || !adminRole) redirect("/account");

  const [products, orders, categories, customers] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("categories").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
  ]);

  const stats = [
    { label: "Products", value: products.count ?? 0, icon: Boxes, href: "#products" },
    { label: "Orders", value: orders.count ?? 0, icon: ClipboardList, href: "#orders" },
    { label: "Categories", value: categories.count ?? 0, icon: FolderTree, href: "#categories" },
    { label: "Customers", value: customers.count ?? 0, icon: Users, href: "#customers" },
  ];

  return (
    <main className="min-h-screen bg-[#f7f6f5] text-[#171719]">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-neutral-200 bg-white p-6 lg:flex">
        <Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <p className="mt-2 text-[10px] font-bold uppercase tracking-[.2em] text-neutral-400">Store administration</p>
        <nav className="mt-12 space-y-2 text-sm font-medium">
          <a href="#overview" className="block rounded-lg bg-red-50 px-4 py-3 text-[#c9142d]">Overview</a>
          <Link href="/admin/products" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Products</Link>
          <Link href="/admin/orders" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Orders</Link>
          <Link href="/admin/reviews" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Product reviews</Link>
          <Link href="/admin/customers" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Customers</Link>
          <a href="#categories" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Categories</a>
          <a href="#customers" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Customers</a>
        </nav>
        <div className="mt-auto rounded-xl bg-[#faf8f7] p-4 text-xs leading-5 text-neutral-500"><ShieldCheck className="mb-2 text-[#c9142d]" size={20}/>Admin-only area. Access is checked on the server against the database role.</div>
      </aside>
      <section className="px-5 py-7 sm:px-8 lg:ml-64 lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Store control centre</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Overview</h1><p className="mt-1 text-sm text-neutral-500">Signed in as {user.email}</p></div>
          <div className="flex items-center gap-2"><NotificationBell audience="admin"/><Link href="/" className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold">View store</Link><form action="/auth/signout" method="post"><button className="rounded-lg bg-[#c9142d] px-4 py-2.5 text-sm font-semibold text-white">Sign out</button></form></div>
        </header>
        <div id="overview" className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({label,value,icon:Icon,href})=><a key={label} href={href} className="rounded-2xl border border-neutral-200 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-center justify-between"><span className="text-sm text-neutral-500">{label}</span><span className="rounded-xl bg-red-50 p-3 text-[#c9142d]"><Icon size={20}/></span></div><p className="mt-5 text-3xl font-semibold tabular-nums">{value}</p><span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#c9142d]">View section <ArrowUpRight size={13}/></span></a>)}
        </div>
        <div className="mt-8 grid gap-5 xl:grid-cols-2">
          <section id="products" className="rounded-2xl border border-neutral-200 bg-white p-6"><h2 className="text-lg font-semibold">Product management</h2><p className="mt-2 text-sm leading-6 text-neutral-500">Create and edit products, upload catalogue images, manage stock, set categories and control publishing.</p><Link href="/admin/products" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-4 py-2.5 text-xs font-semibold text-white">Manage products <ArrowUpRight size={14}/></Link></section>
          <section id="orders" className="rounded-2xl border border-neutral-200 bg-white p-6"><h2 className="text-lg font-semibold">Orders & fulfilment</h2><p className="mt-2 text-sm leading-6 text-neutral-500">Review incoming orders, customer details and order fulfilment status. Delivery charges remain separate and are communicated by the delivery partner.</p><Link href="/admin/orders" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-4 py-2.5 text-xs font-semibold text-white">Manage orders <ArrowUpRight size={14}/></Link></section>
          <section className="rounded-2xl border border-neutral-200 bg-white p-6"><h2 className="text-lg font-semibold">Customer reviews</h2><p className="mt-2 text-sm leading-6 text-neutral-500">Moderate verified-purchase feedback before it appears on product pages.</p><Link href="/admin/reviews" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-4 py-2.5 text-xs font-semibold text-white">Review submissions <ArrowUpRight size={14}/></Link></section>
          <section id="categories" className="rounded-2xl border border-neutral-200 bg-white p-6"><h2 className="text-lg font-semibold">Categories</h2><p className="mt-2 text-sm leading-6 text-neutral-500">Manage the category structure for physical and digital products.</p></section>
          <section id="customers" className="rounded-2xl border border-neutral-200 bg-white p-6"><h2 className="text-lg font-semibold">Customers</h2><p className="mt-2 text-sm leading-6 text-neutral-500">Open customer profiles, inspect order history and see all submitted product reviews with their moderation status.</p><Link href="/admin/customers" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-4 py-2.5 text-xs font-semibold text-white">View customers <ArrowUpRight size={14}/></Link></section>
        </div>
      </section>
    </main>
  );
}
