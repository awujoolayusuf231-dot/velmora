"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, Minus, Plus, ShoppingBag, Truck, ShieldCheck } from "lucide-react";

type ProductImage = { id: string; url: string; alt: string };
type Variant = { id: string; name: string; sku: string | null; options: unknown; price: number | null; stockQuantity: number };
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
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const selectedVariant = product.variants.find((variant) => variant.id === selectedVariantId);
  const requiresVariant = product.variants.length > 0;
  const activeStock = selectedVariant?.stockQuantity ?? product.stockQuantity;
  const unavailable = requiresVariant && !selectedVariant
    ? true
    : product.trackInventory && activeStock <= 0;
  const unitPrice = selectedVariant?.price ?? product.price;
  const displaySku = selectedVariant?.sku || product.sku;
  const optionDescription = selectedVariant?.options && typeof selectedVariant.options === "object" && !Array.isArray(selectedVariant.options)
    ? Object.entries(selectedVariant.options as Record<string, unknown>).map(([key, value]) => `${key}: ${String(value)}`).join(" · ")
    : "";

  function addToBag() {
    try {
      const current = JSON.parse(window.localStorage.getItem("velmora-cart") || "{}") as Record<string, number>;
      const lineKey = selectedVariant ? `${product.id}::${selectedVariant.id}` : product.id;
      current[lineKey] = (current[lineKey] || 0) + quantity;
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
        {displaySku && <p className="mt-2 text-[11px] text-neutral-400">SKU: {displaySku}</p>}
        {requiresVariant && <div className="mt-6">
          <label htmlFor="product-variant" className="mb-2 block text-xs font-semibold text-neutral-700">Choose an option <span className="text-[#c9142d]">*</span></label>
          <select id="product-variant" value={selectedVariantId} onChange={(event) => { setSelectedVariantId(event.target.value); setQuantity(1); setAdded(false); }} className="h-12 w-full border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-[#c9142d]">
            <option value="">Select an available option</option>
            {product.variants.map((variant) => <option key={variant.id} value={variant.id} disabled={product.trackInventory && variant.stockQuantity <= 0}>{variant.name}{product.trackInventory && variant.stockQuantity <= 0 ? " — Out of stock" : ""}</option>)}
          </select>
          {optionDescription && <p className="mt-2 text-xs text-neutral-500">{optionDescription}</p>}
        </div>}
        <div className="mt-5 flex flex-wrap items-center gap-3"><strong className="text-2xl font-semibold text-[#c9142d]">{money(unitPrice)}</strong>{product.compareAtPrice && product.compareAtPrice > unitPrice && <><span className="text-sm text-neutral-400 line-through">{money(product.compareAtPrice)}</span><span className="bg-red-50 px-2 py-1 text-[10px] font-bold text-[#c9142d]">SAVE {Math.round((1 - unitPrice / product.compareAtPrice) * 100)}%</span></>}</div>
        {product.shortDescription && <p className="mt-5 text-sm leading-7 text-neutral-600">{product.shortDescription}</p>}
        <div className="my-7 h-px bg-neutral-200"/>
        {product.trackInventory && (!requiresVariant || selectedVariant) && <p className={`mb-5 flex items-center gap-2 text-xs font-semibold ${unavailable ? "text-red-600" : activeStock <= 5 ? "text-amber-700" : "text-emerald-700"}`}><span className={`h-2 w-2 rounded-full ${unavailable ? "bg-red-500" : activeStock <= 5 ? "bg-amber-500" : "bg-emerald-500"}`}/>{unavailable ? "Currently out of stock" : activeStock <= 5 ? `Only ${activeStock} left in stock` : "In stock and ready to order"}</p>}
        {requiresVariant && !selectedVariant && <p className="mb-4 text-xs text-neutral-500">Choose an option before adding this product to your bag.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-12 items-center border border-neutral-200"><button disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="grid h-11 w-11 place-items-center disabled:opacity-30" aria-label="Decrease quantity"><Minus size={15}/></button><span className="w-8 text-center text-sm font-semibold">{quantity}</span><button disabled={product.trackInventory && quantity >= activeStock} onClick={() => setQuantity((value) => value + 1)} className="grid h-11 w-11 place-items-center disabled:opacity-30" aria-label="Increase quantity"><Plus size={15}/></button></div>
          <button onClick={addToBag} disabled={unavailable} className="flex h-12 flex-1 items-center justify-center gap-2 bg-[#c9142d] px-6 text-sm font-semibold text-white transition hover:bg-[#a90f25] disabled:cursor-not-allowed disabled:opacity-40"><ShoppingBag size={17}/>{added ? "Added to bag" : "Add to bag"}</button>
        </div>
        {added && <p role="status" className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700"><Check size={15}/> Added to your bag. Use the Bag button above to review your items without leaving this page.</p>}
        <div className="mt-7 grid gap-3 border-y border-neutral-200 py-5 sm:grid-cols-2"><div className="flex gap-3"><Truck className="mt-0.5 text-[#c9142d]" size={19}/><div><p className="text-xs font-semibold">Nationwide delivery</p><p className="mt-1 text-[11px] leading-5 text-neutral-500">Delivery is arranged with a delivery partner after ordering.</p></div></div><div className="flex gap-3"><ShieldCheck className="mt-0.5 text-[#c9142d]" size={19}/><div><p className="text-xs font-semibold">Clear delivery pricing</p><p className="mt-1 text-[11px] leading-5 text-neutral-500">Delivery fee is separate and will be communicated before dispatch.</p></div></div></div>
        <section className="mt-8"><h2 className="text-sm font-semibold">Product details</h2><div className="mt-3 whitespace-pre-line text-sm leading-7 text-neutral-600">{product.description || "More information about this product will be added soon."}</div></section>
      </div>
    </div>
  );
}
