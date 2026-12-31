import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "velmora-product-images";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
type Props = { params: Promise<{ slug: string }> };

async function loadStore(slug: string) {
  const sb = await createClient();
  const { data: vendor, error } = await sb.from("vendors")
    .select("id,business_name,store_slug,store_description,about,logo_url,banner_url,store_notice")
    .eq("store_slug", slug.toLowerCase()).eq("account_status", "approved").eq("is_active", true).maybeSingle();
  if (error || !vendor) return null;
  const { data: rows, error: productError } = await sb.from("products")
    .select("id,name,slug,short_description,price,compare_at_price,stock_quantity,track_inventory,product_images(storage_path,alt_text,sort_order)")
    .eq("vendor_id", vendor.id).eq("is_published", true).order("created_at", { ascending: false });
  if (productError) throw new Error("This storefront is temporarily unavailable.");
  const products = (rows || []).map((p) => {
    const first = [...(p.product_images || [])].sort((a,b)=>a.sort_order-b.sort_order)[0];
    return { ...p, image: first ? sb.storage.from(BUCKET).getPublicUrl(first.storage_path).data.publicUrl : "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900&q=85" };
  });
  return { vendor, products };
}

export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {slug}=await params; const data=await loadStore(slug);
 return {title:data?data.vendor.business_name+" — Vendor Storefront":"Storefront not found",description:data?.vendor.store_description||data?.vendor.about||"Shop this vendor on Velmora."};
}

export default async function VendorStorePage({params}:Props){
 const {slug}=await params; const data=await loadStore(slug); if(!data)notFound();
 const {vendor,products}=data;
 return <main className="min-h-screen bg-[#faf9f8] text-[#171719]">
  <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-neutral-200 bg-white/95 px-4 backdrop-blur sm:px-8">
   <Link href="/" className="text-2xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
   <Link href="/" className="text-xs font-semibold text-neutral-600 hover:text-[#c9142d]">Explore marketplace ↗</Link>
  </header>
  <section className="relative overflow-hidden bg-[#211d1e]">
   <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/10"/>
   {vendor.banner_url&&<Image src={vendor.banner_url} alt="" fill priority unoptimized className="object-cover"/>}
   <div className="relative mx-auto flex min-h-[260px] max-w-7xl items-end gap-4 px-5 py-9 text-white sm:min-h-[340px] sm:px-8 sm:py-12">
    {vendor.logo_url&&<Image src={vendor.logo_url} alt="" width={76} height={76} unoptimized className="h-16 w-16 rounded-2xl border border-white/30 bg-white object-cover sm:h-20 sm:w-20"/>}
    <div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-white/70">Independent store on Velmora</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-5xl">{vendor.business_name}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-white/80">{vendor.store_description||vendor.about||"Discover products from this Velmora vendor."}</p></div>
   </div>
  </section>
  <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
   {vendor.store_notice&&<p className="mb-6 rounded-xl border border-neutral-200 bg-white p-4 text-sm text-neutral-600">{vendor.store_notice}</p>}
   <div className="mb-6 flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#c9142d]">THE COLLECTION</p><h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Shop this store</h2><p className="mt-2 text-sm text-neutral-500">{products.length} {products.length===1?"product":"products"} available</p></div><Link href="/" className="text-xs font-semibold text-[#c9142d]">Back to Velmora</Link></div>
   {products.length?<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">{products.map(p=><Link key={p.id} href={`/products/${p.slug}`} className="group overflow-hidden rounded-xl border border-neutral-200 bg-white p-2 transition hover:-translate-y-0.5 hover:shadow-lg sm:p-3"><div className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100"><Image src={p.image} alt={p.name} fill unoptimized sizes="(max-width:640px) 50vw,25vw" className="object-cover transition duration-500 group-hover:scale-105"/></div><h3 className="mt-3 line-clamp-2 text-sm font-semibold">{p.name}</h3>{p.short_description&&<p className="mt-1 line-clamp-2 text-xs text-neutral-500">{p.short_description}</p>}<p className="mt-2 text-sm font-semibold text-[#c9142d]">{money(Number(p.price))}</p>{p.track_inventory&&<p className="mt-1 text-[10px] text-neutral-400">{p.stock_quantity>0?"In stock":"Currently unavailable"}</p>}</Link>)}</div>:<div className="rounded-2xl border border-dashed border-neutral-300 bg-white px-5 py-16 text-center"><h3 className="text-lg font-semibold">This store is getting ready</h3><p className="mt-2 text-sm text-neutral-500">The vendor has not published any products yet. Please check back soon.</p></div>}
  </div>
  <footer className="bg-[#171719] px-5 py-8 text-center text-xs text-neutral-400">Storefront powered by Velmora · © {new Date().getFullYear()} Velmora</footer>
 </main>;
}
