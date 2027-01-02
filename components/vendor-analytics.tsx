"use client";

type Point = { day?: string; month?: string; sales: number };
type Product = { product_id: string; product_name: string; units_sold: number; gross_sales: number };
type Analytics = {
  summary: { paid_orders: number; units_sold: number; gross_paid_sales: number; month_orders: number; month_gross_sales: number; month_units_sold: number };
  daily_sales: Point[]; monthly_sales: Point[]; top_products: Product[];
  inventory: { low_stock: number; out_of_stock: number; total_products: number };
  fulfilment: { total_fulfilments: number; delivered: number; in_progress: number };
  generated_at: string;
};
const money=(v:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(v)||0);
const shortMoney=(v:number)=>{const n=Number(v)||0;return n>=1000000?"₦"+(n/1000000).toFixed(1)+"m":n>=1000?"₦"+(n/1000).toFixed(0)+"k":"₦"+n.toFixed(0)};
const dateLabel=(value:string,options:Intl.DateTimeFormatOptions)=>new Date(value+"T12:00:00").toLocaleDateString("en-NG",options);

export function VendorAnalytics({data}:{data:Analytics}) {
 const s=data.summary, daily=data.daily_sales||[], monthly=data.monthly_sales||[];
 const maxDaily=Math.max(1,...daily.map(x=>Number(x.sales)||0));
 const maxMonthly=Math.max(1,...monthly.map(x=>Number(x.sales)||0));
 function exportCsv(){
  const rows=[["Velmora vendor sales report"],["Generated",new Date(data.generated_at).toLocaleString("en-NG")],[],["Summary","Value"],["Gross paid sales",s.gross_paid_sales],["Paid orders",s.paid_orders],["Units sold",s.units_sold],[],["Daily sales (last 14 days)"],["Date","Gross paid sales"],...daily.map(x=>[x.day||"",String(x.sales)]) ,[],["Top products"],["Product","Units sold","Gross paid sales"],...data.top_products.map(x=>[x.product_name,String(x.units_sold),String(x.gross_sales)])];
  const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
  const a=document.createElement("a");a.href=url;a.download="velmora-vendor-sales-report.csv";a.click();URL.revokeObjectURL(url);
 }
 const cards=[
  {label:"Gross paid sales",value:money(s.gross_paid_sales),sub:"All-time paid orders"},
  {label:"Paid orders",value:s.paid_orders.toLocaleString("en-NG"),sub:"Orders containing your products"},
  {label:"Units sold",value:s.units_sold.toLocaleString("en-NG"),sub:"Across paid orders"},
  {label:"This month",value:money(s.month_gross_sales),sub:s.month_orders+" paid orders · "+s.month_units_sold+" units"}
 ];
 return <div className="mt-6 space-y-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Business overview</h2><p className="mt-1 text-xs text-neutral-500">Sales figures reflect paid orders for your products. They are not wallet balances or amounts held by Velmora.</p></div><button onClick={exportCsv} className="rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-neutral-50">Download sales report</button></div>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(c=><article key={c.label} className="rounded-2xl border border-neutral-200 bg-white p-5"><p className="text-xs font-medium text-neutral-500">{c.label}</p><p className="mt-2 text-2xl font-semibold tracking-tight">{c.value}</p><p className="mt-1 text-xs text-neutral-500">{c.sub}</p></article>)}</div>
  <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"><div className="flex items-end justify-between gap-3"><div><h2 className="font-semibold">Daily sales</h2><p className="mt-1 text-xs text-neutral-500">Last 14 days · gross paid sales</p></div><span className="text-xs text-neutral-500">{shortMoney(maxDaily)} max</span></div><div className="mt-6 flex h-44 items-end gap-1.5 sm:gap-3">{daily.map((x,i)=><div key={x.day||i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"><div title={money(x.sales)} className="w-full max-w-8 rounded-t-md bg-[#c9142d] hover:opacity-80" style={{height:Math.max(3,(Number(x.sales)/maxDaily)*132)}}/><span className="text-[9px] text-neutral-500 sm:text-[10px]">{x.day?dateLabel(x.day,{day:"numeric",month:"short"}):""}</span></div>)}</div></section>
  <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"><h2 className="font-semibold">Monthly sales trend</h2><p className="mt-1 text-xs text-neutral-500">Last six months plus current month</p><div className="mt-5 space-y-3">{monthly.map((x,i)=><div key={x.month||i} className="grid grid-cols-[76px_1fr_auto] items-center gap-3 text-xs"><span className="text-neutral-500">{x.month?dateLabel(x.month,{month:"short",year:"2-digit"}):""}</span><div className="h-2.5 overflow-hidden rounded-full bg-neutral-100"><div className="h-full rounded-full bg-[#c9142d]" style={{width:(Number(x.sales)/maxMonthly*100)+"%"}}/></div><strong className="min-w-16 text-right">{money(x.sales)}</strong></div>)}</div></section>
  <div className="grid gap-5 lg:grid-cols-2">
   <section className="rounded-2xl border border-neutral-200 bg-white p-5"><h2 className="font-semibold">Best-selling products</h2><p className="mt-1 text-xs text-neutral-500">Ranked by units sold</p>{data.top_products.length===0?<p className="mt-5 text-sm text-neutral-500">Your product sales will appear here after your first paid order.</p>:<div className="mt-4 divide-y divide-neutral-100">{data.top_products.map((p,i)=><div key={p.product_id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="text-sm font-semibold">{i+1}. {p.product_name}</p><p className="mt-1 text-xs text-neutral-500">{p.units_sold} units sold</p></div><strong className="shrink-0 text-sm">{money(p.gross_sales)}</strong></div>)}</div>}</section>
   <section className="rounded-2xl border border-neutral-200 bg-white p-5"><h2 className="font-semibold">Inventory health</h2><p className="mt-1 text-xs text-neutral-500">Published products in your store</p><div className="mt-5 grid grid-cols-3 gap-2"><div className="rounded-xl bg-neutral-50 p-3"><p className="text-xl font-semibold">{data.inventory.total_products}</p><p className="mt-1 text-[11px] text-neutral-500">Products</p></div><div className="rounded-xl bg-amber-50 p-3"><p className="text-xl font-semibold text-amber-800">{data.inventory.low_stock}</p><p className="mt-1 text-[11px] text-amber-800">Low stock</p></div><div className="rounded-xl bg-red-50 p-3"><p className="text-xl font-semibold text-red-700">{data.inventory.out_of_stock}</p><p className="mt-1 text-[11px] text-red-700">Out of stock</p></div></div><p className="mt-4 text-xs text-neutral-500">Low stock means 1–5 units remaining. Update inventory from Product management.</p></section>
  </div>
  <section className="rounded-2xl border border-neutral-200 bg-white p-5"><h2 className="font-semibold">Fulfilment performance</h2><div className="mt-4 grid grid-cols-3 gap-3"><div><p className="text-2xl font-semibold">{data.fulfilment.total_fulfilments}</p><p className="text-xs text-neutral-500">Total orders</p></div><div><p className="text-2xl font-semibold text-emerald-700">{data.fulfilment.delivered}</p><p className="text-xs text-neutral-500">Delivered</p></div><div><p className="text-2xl font-semibold">{data.fulfilment.in_progress}</p><p className="text-xs text-neutral-500">In progress</p></div></div></section>
  <p className="text-[11px] text-neutral-400">Updated {new Date(data.generated_at).toLocaleString("en-NG")}. Sales values are gross paid item totals before any refunds or adjustments.</p>
 </div>;
}
