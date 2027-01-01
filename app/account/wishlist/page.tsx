import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Heart, ShoppingBag } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const IMAGE_BUCKET = "velmora-product-images";

export const dynamic = "force-dynamic";
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

export default async function WishlistPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account/wishlist");
  const { data: saved, error } = await supabase.from("customer_wishlists")
    .select("created_at,product:products(id,name,slug,price,is_published,product_images(storage_path,sort_order))")
    .eq("user_id", user.id).order("created_at", { ascending: false });
  if (error) throw new Error("Your wishlist could not be loaded. Please refresh and try again.");
  const products = (saved || []).flatMap((row) => {
    const product = Array.isArray(row.product) ? row.product[0] : row.product;
    return product && product.is_published ? [{ ...product, createdAt: row.created_at }] : [];
  });

  return <main className="min-h-screen bg-[#f7f6f4] text-[#171719]">
    <header className="border-b border-neutral-200 bg-white"><div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-7"><Link href="/" className="text-[27px] font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><Link href="/account" className="text-sm font-semibold text-neutral-600 hover:text-[#c9142d]">My account</Link></div></header>
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-7">
      <div className="mb-7"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Your saved items</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">My wishlist</h1><p className="mt-2 text-sm text-neutral-500">Keep the products you love in one place.</p></div>
      {!products.length ? <section className="rounded-2xl border border-neutral-200 bg-white px-5 py-14 text-center"><Heart className="mx-auto text-neutral-300" size={34}/><h2 className="mt-4 text-lg font-semibold">Your wishlist is empty</h2><p className="mt-2 text-sm text-neutral-500">Save products you like and they will appear here.</p><Link href="/" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-bold text-white"><ShoppingBag size={16}/> Explore Velmora</Link></section>
      : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{products.map((product) => { const images = Array.isArray(product.product_images) ? product.product_images : []; const image = [...images].sort((a,b) => a.sort_order - b.sort_order)[0]; const imageUrl = image?.storage_path ? supabase.storage.from(IMAGE_BUCKET).getPublicUrl(image.storage_path).data.publicUrl : null; return <Link key={product.id} href={"/products/"+product.slug} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white transition hover:-translate-y-0.5 hover:shadow-md"><div className="relative aspect-[4/3] bg-neutral-50">{imageUrl ? <Image src={imageUrl} alt={product.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-contain p-4"/> : <div className="grid h-full place-items-center text-neutral-300"><Heart size={32}/></div>}</div><div className="p-4"><h2 className="line-clamp-2 text-sm font-semibold">{product.name}</h2><p className="mt-2 text-sm font-bold text-[#c9142d]">{money(Number(product.price))}</p><p className="mt-3 text-xs font-semibold text-neutral-500">View product →</p></div></Link>; })}</div>}
    </div>
  </main>;
}
