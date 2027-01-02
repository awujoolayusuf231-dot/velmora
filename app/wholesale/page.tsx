import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const BUCKET = "velmora-product-images";
const FALLBACK = "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900&q=85";
const money = (value:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);

export default async function WholesaleMarketplacePage() {
  const sb = await createClient();
  const { data, error } = await sb.from("products")
    .select("id,name,slug,short_description,price,stock_quantity,minimum_order_quantity,supplier_display_name,supplier_id,product_images(storage_path,alt_text,sort_order)")
    .eq("is_published",true).not("supplier_id","is",null).order("created_at",{ascending:false});
  if(error) throw new Error("The wholesale marketplace is temporarily unavailable.");
  const {data:suppliers}=await sb.from("supplier_storefronts").select("id,supplier_slug");
  const supplierSlugs=new Map((suppliers||[]).map(s=>[s.id,s.supplier_slug]));
  const offers=(data||[]).map(item=>{
    const first=[...(item.product_images||[])].sort((a,b)=>a.sort_order-b.sort_order)[0];
    return {...item,image:first?sb.storage.from(BUCKET).getPublicUrl(first.storage_path).data.publicUrl:FALLBACK,supplierSlug:supplierSlugs.get(item.supplier_id)||null};
  });
  return <main className="min-h-screen bg-[#faf9f8] text-[#171719]">
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-neutral-200 bg-white/95 px-4 backdrop-blur sm:px-8">
      <Link href="/" className="text-2xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
      <nav className="flex items-center gap-4 text-xs font-semibold"><Link href="/" className="text-neutral-600">Retail shop</Link><Link href="/checkout" className="text-[#c9142d]">My bag</Link></nav>
    </header>
    <section className="bg-[#211d1e] px-5 py-12 text-white sm:px-8 sm:py-16"><div className="mx-auto max-w-7xl"><p className="text-[10px] font-bold uppercase tracking-[.24em] text-white/65">VELMORA WHOLESALE</p><h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">Buy more. Get the wholesale price.</h1><p className="mt-4 max-w-2xl text-sm leading-7 text-white/75">Browse approved supplier offers from across our marketplace. Every product shows its minimum order quantity, unit price and available stock before checkout.</p></div></section>
    <section className="mx-auto max-w-7xl px-4 py-9 sm:px-8 sm:py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">APPROVED SUPPLIER OFFERS</p><h2 className="mt-2 text-2xl font-semibold">Wholesale catalogue</h2></div><p className="text-sm text-neutral-500">{offers.length} {offers.length===1?"offer":"offers"}</p></div>
      {offers.length?<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{offers.map(item=><article key={item.id} className="overflow-hidden rounded-xl border border-neutral-200 bg-white p-2 transition hover:-translate-y-0.5 hover:shadow-lg sm:p-3"><Link href={`/products/${item.slug}`} className="group block"><div className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100"><Image src={item.image} alt={item.name} fill unoptimized sizes="(max-width:640px) 50vw,25vw" className="object-cover transition duration-500 group-hover:scale-105"/></div><span className="mt-3 inline-flex rounded-full bg-[#fff1f2] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-[#c9142d]">Wholesale</span><h3 className="mt-2 line-clamp-2 text-sm font-semibold">{item.name}</h3><p className="mt-2 text-sm font-semibold text-[#c9142d]">{money(Number(item.price))} <span className="font-normal text-neutral-500">/ unit</span></p><div className="mt-2 flex flex-wrap justify-between gap-2 border-t border-neutral-100 pt-2 text-[10px] text-neutral-500"><span>MOQ: {item.minimum_order_quantity} units</span><span>{item.stock_quantity} available</span></div></Link><div className="mt-3 border-t border-neutral-100 pt-3 text-[11px] text-neutral-500">Supplier: {item.supplierSlug?<Link className="font-semibold text-[#c9142d] hover:underline" href={`/suppliers/${item.supplierSlug}`}>{item.supplier_display_name||"View supplier"}</Link>:(item.supplier_display_name||"Verified supplier")}</div></article>)}</div>:<div className="rounded-2xl border border-dashed border-neutral-300 bg-white px-5 py-16 text-center"><h3 className="text-lg font-semibold">Wholesale offers are coming soon</h3><p className="mt-2 text-sm text-neutral-500">Approved supplier offers will appear here when available.</p><Link href="/" className="mt-5 inline-flex rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white">Explore retail products</Link></div>}
    </section>
    <footer className="bg-[#171719] px-5 py-8 text-center text-xs text-neutral-400">© {new Date().getFullYear()} Velmora · Wholesale marketplace</footer>
  </main>;
}
