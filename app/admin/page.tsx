import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Boxes, ClipboardList, FolderTree, Users, ArrowUpRight, ShieldCheck, Banknote, RotateCcw, Clock3, TrendingUp, AlertTriangle, PackageCheck } from "lucide-react";
import { NotificationBell } from "@/components/notification-bell";

export const dynamic = "force-dynamic";
const money = (v:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(v);
const dayKey = (v:string) => new Date(v).toLocaleDateString("en-CA",{timeZone:"Africa/Lagos"});

export default async function AdminPage() {
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user) redirect("/login?error=Please%20sign%20in");
 const {data:adminRole,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(roleError||!adminRole) redirect("/account");
 const [products,orders,categories,customers,paid,refunds,unpaid,refundedOrders,recent,inventory]=await Promise.all([
  supabase.from("products").select("id",{count:"exact",head:true}),
  supabase.from("orders").select("id",{count:"exact",head:true}),
  supabase.from("categories").select("id",{count:"exact",head:true}),
  supabase.from("profiles").select("id",{count:"exact",head:true}),
  supabase.from("payments").select("amount,paid_at").eq("status","successful").order("paid_at",{ascending:false}).limit(10000),
  supabase.from("payments").select("amount").eq("status","refunded").limit(10000),
  supabase.from("orders").select("id",{count:"exact",head:true}).neq("payment_status","paid").not("status","in","(cancelled,refunded)"),
  supabase.from("orders").select("id",{count:"exact",head:true}).eq("status","refunded"),
  supabase.from("orders").select("id,order_number,customer_name,total,status,payment_status,created_at").order("created_at",{ascending:false}).limit(8),
  supabase.from("products").select("id,name,stock_quantity,product_variants(id,name,stock_quantity,is_active)").eq("is_published",true).eq("track_inventory",true).order("name").limit(500)
 ]);
 const paidRows=paid.data||[], refundRows=refunds.data||[];
 const revenue=paidRows.reduce((s,p)=>s+Number(p.amount||0),0), refundTotal=refundRows.reduce((s,p)=>s+Number(p.amount||0),0);
 const today=dayKey(new Date().toISOString());
 const todayRevenue=paidRows.filter(p=>p.paid_at&&dayKey(p.paid_at)===today).reduce((s,p)=>s+Number(p.amount||0),0);
 const last7=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=dayKey(d.toISOString());return {key,label:d.toLocaleDateString("en-NG",{weekday:"short",timeZone:"Africa/Lagos"}),amount:paidRows.filter(p=>p.paid_at&&dayKey(p.paid_at)===key).reduce((s,p)=>s+Number(p.amount||0),0)}});
 const maxDay=Math.max(1,...last7.map(d=>d.amount));
 const stockRows=(inventory.data||[]).flatMap((p:any)=>{
  const active=(p.product_variants||[]).filter((v:any)=>v.is_active);
  return active.length
   ? active.map((v:any)=>({id:v.id,productId:p.id,name:p.name,variant:v.name,stock_quantity:Number(v.stock_quantity||0)}))
   : [{id:p.id,productId:p.id,name:p.name,variant:null,stock_quantity:Number(p.stock_quantity||0)}];
 });
 const low=stockRows.filter((p:any)=>p.stock_quantity<=5).sort((a:any,b:any)=>a.stock_quantity-b.stock_quantity).slice(0,10);
 const lowCount=stockRows.filter((p:any)=>p.stock_quantity>0&&p.stock_quantity<=5).length;
 const outCount=stockRows.filter((p:any)=>p.stock_quantity===0).length;
 const metrics=[
  ["Total sales received",money(revenue),"Successful payments only",Banknote],
  ["Sales today",money(todayRevenue),"Payments confirmed today",TrendingUp],
  ["Refunded amount",money(refundTotal),refundRows.length+" refunded payment(s)",RotateCcw],
  ["Awaiting payment",unpaid.count??0,"Orders not yet paid",Clock3],
  ["Total orders",orders.count??0,"All order statuses",ClipboardList],
  ["Refunded orders",refundedOrders.count??0,"Orders marked refunded",RotateCcw],
  ["Successful payments",paidRows.length,"Confirmed payment records",ShieldCheck],
  ["Customers",customers.count??0,"Registered customer profiles",Users]
 ] as const;
 return <main className="min-h-screen bg-[#f7f6f5] text-[#171719]">
  <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-neutral-200 bg-white p-6 lg:flex">
   <Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><p className="mt-2 text-[10px] font-bold uppercase tracking-[.2em] text-neutral-400">Store administration</p>
   <nav className="mt-12 space-y-2 text-sm font-medium"><a href="#overview" className="block rounded-lg bg-red-50 px-4 py-3 text-[#c9142d]">Overview</a><Link href="/admin/products" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Products</Link><Link href="/admin/analytics" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Sales analytics</Link><Link href="/admin/inventory" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Inventory & stock</Link><Link href="/admin/suppliers" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Suppliers & fulfilment</Link><Link href="/admin/partners" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Supplier & vendor accounts</Link><Link href="/admin/vendor-fulfilment" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Vendor fulfilment</Link><Link href="/admin/supplier-catalogue" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Wholesale catalogue review</Link><Link href="/admin/orders" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Orders & payments</Link><Link href="/admin/payments" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Payments & refunds</Link><Link href="/admin/returns" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Returns & requests</Link><Link href="/admin/support" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Customer support</Link><Link href="/admin/reviews" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Product reviews</Link><Link href="/admin/customers" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Customers</Link><a href="#categories" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Categories</a></nav>
   <div className="mt-auto rounded-xl bg-[#faf8f7] p-4 text-xs leading-5 text-neutral-500"><ShieldCheck className="mb-2 text-[#c9142d]" size={20}/>Admin-only area. Access is checked on the server.</div>
  </aside>
  <section className="px-5 py-7 sm:px-8 lg:ml-64 lg:px-10">
   <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Store control centre</p><h1 className="mt-2 text-3xl font-semibold">Business overview</h1><p className="mt-1 text-sm text-neutral-500">Live store performance · {user.email}</p></div><div className="flex items-center gap-2"><NotificationBell audience="admin"/><Link href="/admin/suppliers" className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold">Suppliers & fulfilment</Link><Link href="/" className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold">View store</Link><form action="/auth/signout" method="post"><button className="rounded-lg bg-[#c9142d] px-4 py-2.5 text-sm font-semibold text-white">Sign out</button></form></div></header>
   <div id="overview" className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label,value,note,Icon])=><article key={label} className="rounded-2xl border border-neutral-200 bg-white p-5"><div className="flex items-center justify-between gap-2"><span className="text-sm text-neutral-500">{label}</span><span className="rounded-xl bg-red-50 p-2.5 text-[#c9142d]"><Icon size={19}/></span></div><p className="mt-4 break-words text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-[11px] text-neutral-400">{note}</p></article>)}</div>
   <div className="mt-6 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
    <section className="rounded-2xl border border-neutral-200 bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold">Paid sales · Last 7 days</h2><p className="mt-1 text-xs text-neutral-500">Successful payment records</p></div><span className="text-xs font-semibold text-[#c9142d]">{money(last7.reduce((s,d)=>s+d.amount,0))}</span></div><div className="mt-7 grid h-36 grid-cols-7 items-end gap-2">{last7.map(d=><div key={d.key} className="flex h-full flex-col items-center justify-end gap-2"><div className="flex h-full w-full items-end"><div title={money(d.amount)} className="w-full rounded-t-md bg-[#c9142d]" style={{height:(d.amount?Math.max(5,d.amount/maxDay*100):2)+"%"}}/></div><span className="text-[10px] text-neutral-400">{d.label}</span></div>)}</div></section>
    <section className="rounded-2xl border border-neutral-200 bg-white p-6"><div className="flex items-center gap-2"><AlertTriangle className="text-[#c9142d]" size={18}/><h2 className="text-lg font-semibold">Inventory attention</h2></div><p className="mt-1 text-xs text-neutral-500">{lowCount} low-stock item(s) · {outCount} out of stock. Includes active variants.</p>{low.length?<div className="mt-4 space-y-3">{low.map((p:any)=><div key={p.id} className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-2 text-sm"><span className="min-w-0 truncate">{p.name}{p.variant?<span className="block text-[11px] text-neutral-400">{p.variant}</span>:null}</span><strong className={p.stock_quantity===0?"text-red-600":"text-amber-700"}>{p.stock_quantity===0?"Out of stock":p.stock_quantity+" left"}</strong></div>)}</div>:<div className="mt-5 rounded-xl bg-neutral-50 p-4 text-sm text-neutral-500"><PackageCheck className="mb-2 text-emerald-600" size={20}/>No published stock items currently need a low-stock alert.</div>}<Link href="/admin/inventory" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#c9142d]">Manage inventory <ArrowUpRight size={13}/></Link></section>
   </div>
   <section className="mt-6 overflow-hidden rounded-2xl border border-neutral-200 bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4"><div><h2 className="font-semibold">Recent orders</h2><p className="mt-1 text-xs text-neutral-500">Latest customer activity and payment status</p></div><Link href="/admin/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-[#c9142d]">All orders <ArrowUpRight size={13}/></Link></div>{(recent.data||[]).length?<div className="divide-y divide-neutral-100">{(recent.data||[]).map(o=><div key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"><div className="min-w-0"><p className="text-sm font-semibold">{o.order_number} <span className="font-normal text-neutral-500">· {o.customer_name}</span></p><p className="mt-1 text-[11px] text-neutral-400">{new Date(o.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div><div className="flex items-center gap-3"><span className="text-sm font-semibold">{money(Number(o.total))}</span><span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold "+(o.payment_status==="paid"?"bg-emerald-50 text-emerald-700":"bg-amber-50 text-amber-700")}>{o.payment_status}</span><span className="hidden text-xs capitalize text-neutral-500 sm:inline">{o.status.replaceAll("_"," ")}</span></div></div>)}</div>:<p className="p-8 text-center text-sm text-neutral-500">No orders yet.</p>}</section>
   <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4"><section className="rounded-2xl border border-neutral-200 bg-white p-5"><Boxes className="text-[#c9142d]" size={20}/><p className="mt-3 text-sm text-neutral-500">Products</p><p className="mt-1 text-2xl font-semibold">{products.count??0}</p><Link href="/admin/products" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#c9142d]">Manage products <ArrowUpRight size={13}/></Link></section><section id="categories" className="rounded-2xl border border-neutral-200 bg-white p-5"><FolderTree className="text-[#c9142d]" size={20}/><p className="mt-3 text-sm text-neutral-500">Categories</p><p className="mt-1 text-2xl font-semibold">{categories.count??0}</p></section><section className="rounded-2xl border border-neutral-200 bg-white p-5"><ClipboardList className="text-[#c9142d]" size={20}/><p className="mt-3 text-sm text-neutral-500">Orders</p><p className="mt-1 text-2xl font-semibold">{orders.count??0}</p><Link href="/admin/orders" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#c9142d]">Manage orders <ArrowUpRight size={13}/></Link></section><section className="rounded-2xl border border-neutral-200 bg-white p-5"><Users className="text-[#c9142d]" size={20}/><p className="mt-3 text-sm text-neutral-500">Customers</p><p className="mt-1 text-2xl font-semibold">{customers.count??0}</p><Link href="/admin/customers" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#c9142d]">View customers <ArrowUpRight size={13}/></Link></section></div>
   <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-4 text-xs leading-5 text-neutral-500"><strong className="text-neutral-700">Reporting note:</strong> Sales and refunded amounts use payment records and provider payment status. Order totals are not counted as received revenue. Refund processing remains subject to Paystack confirmation.</div>
  </section>
 </main>;
}
