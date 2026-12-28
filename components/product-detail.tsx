"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, Minus, Plus, ShoppingBag, Truck, ShieldCheck } from "lucide-react";

type ProductImage = { id: string; url: string; alt: string };
type Variant = { id: string; name: string; options: unknown; price: number | null; stockQuantity: number };
type Product = {
  id: string; name: string; slug: string; sku: string | null; category: string;
  shortDescription: string; description: string; productType: string; price: number;
  compareAtPrice: number | null; currency: string; stockQuantity: number;
  trackInventory: boolean; isFeatured: boolean; images: ProductImage[]; variants: Variant[];
};

const money = (amount: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);

export function ProductDetail({ product }: { product: Product }) {
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const unavailable = product.trackInventory && product.stockQuantity <= 0;

  function addToBag() {
    try {
      const current = JSON.parse(window.localStorage.getItem("velmora-cart") || "{}") as Record<string, number>;
      current[product.id] = (current[product.id] || 0) + quantity;
      window.localStorage.setItem("velmora-cart", JSON.stringify(current));
      window.dispatchEvent(new Event("velmora-cart-updated"));
      setAdded(true);
    } catch {
      setAdded(false);
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="grid gap-3 sm:grid-cols-[88px_1fr]">
        {product.images.length > 1 && <div className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:flex-col">{product.images.map((image, index) => <button key={image.id} onClick={() => setActiveImage(index)} aria-label={`View image ${index + 1}`} className={`relative h-20 w-16 shrink-0 overflow-hidden border-2 sm:h-24 sm:w-full ${activeImage === index ? "border-[#c9142d]" : "border-transparent"}`}><Image src={image.url} alt={image.alt} fill sizes="88px" className="object-cover"/></button>)}</div>}
        <div className="relative order-1 aspect-[4/4.7] overflow-hidden bg-[#f0eeeb] sm:order-2"><Image src={product.images[activeImage]?.url || product.images[0].url} alt={product.images[activeImage]?.alt || product.name} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-contain"/></div>
      </div>
      <div className="py-2 lg:py-8">
        <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">{product.category}{product.productType === "digital" ? " · Digital product" : ""}</p>
        <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-[-.04em] sm:text-4xl">{product.name}</h1>
        {product.sku && <p className="mt-2 text-[11px] text-neutral-400">SKU: {product.sku}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-3"><strong className="text-2xl font-semibold text-[#c9142d]">{money(product.price)}</strong>{product.compareAtPrice && product.compareAtPrice > product.price && <><span className="text-sm text-neutral-400 line-through">{money(product.compareAtPrice)}</span><span className="bg-red-50 px-2 py-1 text-[10px] font-bold text-[#c9142d]">SAVE {Math.round((1 - product.price / product.compareAtPrice) * 100)}%</span></>}</div>
        {product.shortDescription && <p className="mt-5 text-sm leading-7 text-neutral-600">{product.shortDescription}</p>}
        <div className="my-7 h-px bg-neutral-200"/>
        {product.trackInventory && <p className={`mb-5 flex items-center gap-2 text-xs font-semibold ${unavailable ? "text-red-600" : product.stockQuantity <= 5 ? "text-amber-700" : "text-emerald-700"}`}><span className={`h-2 w-2 rounded-full ${unavailable ? "bg-red-500" : product.stockQuantity <= 5 ? "bg-amber-500" : "bg-emerald-500"}`}/>{unavailable ? "Currently out of stock" : product.stockQuantity <= 5 ? `Only ${product.stockQuantity} left in stock` : "In stock and ready to order"}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-12 items-center border border-neutral-200"><button disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="grid h-11 w-11 place-items-center disabled:opacity-30" aria-label="Decrease quantity"><Minus size={15}/></button><span className="w-8 text-center text-sm font-semibold">{quantity}</span><button disabled={product.trackInventory && quantity >= product.stockQuantity} onClick={() => setQuantity((value) => value + 1)} className="grid h-11 w-11 place-items-center disabled:opacity-30" aria-label="Increase quantity"><Plus size={15}/></button></div>
          <button onClick={addToBag} disabled={unavailable} className="flex h-12 flex-1 items-center justify-center gap-2 bg-[#c9142d] px-6 text-sm font-semibold text-white transition hover:bg-[#a90f25] disabled:cursor-not-allowed disabled:opacity-40"><ShoppingBag size={17}/>{added ? "Added to bag" : "Add to bag"}</button>
        </div>
        {added && <p role="status" className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700"><Check size={15}/> Added to your bag. Your bag will be available when you return to the storefront.</p>}
        <div className="mt-7 grid gap-3 border-y border-neutral-200 py-5 sm:grid-cols-2"><div className="flex gap-3"><Truck className="mt-0.5 text-[#c9142d]" size={19}/><div><p className="text-xs font-semibold">Nationwide delivery</p><p className="mt-1 text-[11px] leading-5 text-neutral-500">Delivery is arranged with a delivery partner after ordering.</p></div></div><div className="flex gap-3"><ShieldCheck className="mt-0.5 text-[#c9142d]" size={19}/><div><p className="text-xs font-semibold">Clear delivery pricing</p><p className="mt-1 text-[11px] leading-5 text-neutral-500">Delivery fee is separate and will be communicated before dispatch.</p></div></div></div>
        <section className="mt-8"><h2 className="text-sm font-semibold">Product details</h2><div className="mt-3 whitespace-pre-line text-sm leading-7 text-neutral-600">{product.description || "More information about this product will be added soon."}</div></section>
      </div>
    </div>
  );
}
