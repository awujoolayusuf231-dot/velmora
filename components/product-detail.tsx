"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Minus, Plus, ShoppingBag, Truck, ShieldCheck } from "lucide-react";
import { WishlistButton } from "@/components/wishlist-button";

type ProductImage = { id: string; url: string; alt: string };
type Variant = { id: string; name: string; sku: string | null; options: unknown; price: number | null; stockQuantity: number };
type Product = {
  id: string; name: string; slug: string; sku: string | null; category: string;
  shortDescription: string; description: string; productType: string; price: number;
  compareAtPrice: number | null; currency: string; stockQuantity: number;
  trackInventory: boolean; isFeatured: boolean; images: ProductImage[]; variants: Variant[]; specifications: { label: string; value: string }[];
  supplierId?: string | null; supplierName?: string | null; minimumOrderQuantity?: number;
};

const money = (amount: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);

export function ProductDetail({ product }: { product: Product }) {
  const [activeImage, setActiveImage] = useState(0);
  const minimumQuantity = product.supplierId ? Math.max(1, product.minimumOrderQuantity || 1) : 1;
  const [quantity, setQuantity] = useState(minimumQuantity);
  const [added, setAdded] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const selectedVariant = product.variants.find((variant) => variant.id === selectedVariantId);
  const requiresVariant = product.variants.length > 0;
  const activeStock = selectedVariant?.stockQuantity ?? product.stockQuantity;
  const unavailable = (requiresVariant && !selectedVariant)
    || (product.trackInventory && activeStock < minimumQuantity);
  const unitPrice = selectedVariant?.price ?? product.price;
  const displaySku = selectedVariant?.sku || product.sku;
  const optionDescription = selectedVariant?.options && typeof selectedVariant.options === "object" && !Array.isArray(selectedVariant.options)
    ? Object.entries(selectedVariant.options as Record<string, unknown>).map(([key, value]) => `${key}: ${String(value)}`).join(" · ")
    : "";

  function changeImage(direction: number) { setActiveImage((current) => (current + direction + product.images.length) % product.images.length); }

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
      <div className="grid gap-3 sm:grid-cols-[76px_minmax(0,1fr)] lg:sticky lg:top-28">
        {product.images.length > 1 && <div className="order-2 flex gap-2 overflow-x-auto sm:order-1 sm:flex-col">{product.images.map((image, index) => <button key={image.id} onClick={() => setActiveImage(index)} aria-label={`View image ${index + 1}`} className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white sm:h-24 sm:w-full ${activeImage === index ? "border-[#c9142d]" : "border-neutral-100"}`}><Image src={image.url} alt={image.alt} fill sizes="88px" className="object-cover"/></button>)}</div>}
        <div className="relative order-1 aspect-square overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-[0_12px_40px_rgba(0,0,0,.045)] sm:order-2">
          <Image src={product.images[activeImage]?.url || product.images[0].url} alt={product.images[activeImage]?.alt || product.name} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-contain p-3 sm:p-6"/>
          {product.images.length > 1 && <>
            <button type="button" onClick={() => changeImage(-1)} aria-label="Previous product image" className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-neutral-200 bg-white/95 text-neutral-800 shadow-sm hover:text-[#c9142d]"><ChevronLeft size={20}/></button>
            <button type="button" onClick={() => changeImage(1)} aria-label="Next product image" className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-neutral-200 bg-white/95 text-neutral-800 shadow-sm hover:text-[#c9142d]"><ChevronRight size={20}/></button>
            <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-1 text-[10px] font-semibold text-white">{activeImage + 1} / {product.images.length}</span>
          </>}
        </div>
      </div>
      <div className="rounded-2xl border border-neutral-100 bg-white p-5 shadow-[0_10px_36px_rgba(0,0,0,.035)] sm:p-7 lg:p-8">
        <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">{product.category}{product.productType === "digital" ? " · Digital product" : ""}</p>
        <h1 className="mt-3 text-[clamp(1.8rem,3vw,2.7rem)] font-semibold leading-[1.12] tracking-[-.045em]">{product.name}</h1>
        {displaySku && <p className="mt-2 text-[11px] text-neutral-400">SKU: {displaySku}</p>}
        {product.supplierId && <div className="mt-4 rounded-xl border border-[#f1d6d9] bg-[#fff7f7] p-4"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#c9142d]">Verified supplier wholesale offer</p><p className="mt-1 text-sm font-semibold">{product.supplierName || "Velmora supplier"}</p><p className="mt-2 text-xs leading-5 text-neutral-600">Minimum order: <strong>{minimumQuantity} units</strong>. Wholesale price is per unit; your order must meet this minimum.</p></div>}
        {requiresVariant && <div className="mt-6">
          <label htmlFor="product-variant" className="mb-2 block text-xs font-semibold text-neutral-700">Choose an option <span className="text-[#c9142d]">*</span></label>
          <select id="product-variant" value={selectedVariantId} onChange={(event) => { setSelectedVariantId(event.target.value); setQuantity(minimumQuantity); setAdded(false); }} className="h-12 w-full border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-[#c9142d]">
            <option value="">Select an available option</option>
            {product.variants.map((variant) => <option key={variant.id} value={variant.id} disabled={product.trackInventory && variant.stockQuantity <= 0}>{variant.name}{product.trackInventory && variant.stockQuantity <= 0 ? " — Out of stock" : ""}</option>)}
          </select>
          {selectedVariant && optionDescription && <p className="mt-2 text-xs text-neutral-500">{optionDescription}</p>}{selectedVariant && product.trackInventory && <p className={`mt-2 text-xs font-medium ${selectedVariant.stockQuantity > 0 ? "text-emerald-700" : "text-red-600"}`}>{selectedVariant.stockQuantity > 0 ? `${selectedVariant.stockQuantity} available for this option` : "This option is out of stock"}</p> }
        </div>}
        <div className="mt-5 flex flex-wrap items-baseline gap-3"><strong className="text-2xl font-semibold text-[#c9142d]">{money(unitPrice)}</strong>{product.compareAtPrice && product.compareAtPrice > unitPrice && <><span className="text-sm text-neutral-400 line-through">{money(product.compareAtPrice)}</span><span className="bg-red-50 px-2 py-1 text-[10px] font-bold text-[#c9142d]">SAVE {Math.round((1 - unitPrice / product.compareAtPrice) * 100)}%</span></>}</div>
        {product.shortDescription && <p className="mt-5 text-sm leading-7 text-neutral-600">{product.shortDescription}</p>}
        <div className="my-6 h-px bg-neutral-100"/>
        <WishlistButton productId={product.id}/>
        {product.trackInventory && (!requiresVariant || selectedVariant) && <p className={`mb-5 flex items-center gap-2 text-xs font-semibold ${unavailable ? "text-red-600" : activeStock <= 5 ? "text-amber-700" : "text-emerald-700"}`}><span className={`h-2 w-2 rounded-full ${unavailable ? "bg-red-500" : activeStock <= 5 ? "bg-amber-500" : "bg-emerald-500"}`}/>{unavailable ? "Currently out of stock" : activeStock <= 5 ? `Only ${activeStock} left in stock` : "In stock and ready to order"}</p>}
        {product.productType === "physical" && <section className="mb-5 rounded-xl border border-neutral-200 bg-[#faf8f7] p-4" aria-label="Delivery information">
          <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900"><Truck size={17} className="text-[#c9142d]"/> Delivery information</div>
          <div className="mt-2 space-y-1 text-xs leading-5 text-neutral-700">
            <p><strong>Within Ibadan:</strong> Free delivery.</p>
            <p><strong>Other locations in Oyo State:</strong> ₦3,000–₦6,000, depending on parcel weight and delivery location. The exact fee is confirmed before dispatch.</p>
            <p><strong>Outside Oyo State:</strong> Delivery cost is negotiated with a logistics/dispatch partner and shared for your approval.</p>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-neutral-500">Delivery charges are separate from the product price and are confirmed with you before dispatch.</p>
        </section>}
        {requiresVariant && !selectedVariant && <p className="mb-4 text-xs text-neutral-500">Choose an option before adding this product to your bag.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-12 items-center rounded-lg border border-neutral-200"><button type="button" disabled={quantity <= minimumQuantity} onClick={() => setQuantity((value) => Math.max(minimumQuantity, value - 1))} className="grid h-11 w-11 place-items-center disabled:opacity-30" aria-label="Decrease quantity"><Minus size={15}/></button><span className="w-8 text-center text-sm font-semibold">{quantity}</span><button type="button" disabled={product.trackInventory && quantity >= activeStock} onClick={() => setQuantity((value) => value + 1)} className="grid h-11 w-11 place-items-center disabled:opacity-30" aria-label="Increase quantity"><Plus size={15}/></button></div>
          <button type="button" onClick={addToBag} disabled={unavailable || (product.trackInventory && quantity > activeStock)} className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-[#c9142d] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a90f25] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9142d] disabled:cursor-not-allowed disabled:opacity-40"><ShoppingBag size={17}/>{added ? "Added to bag" : "Add to bag"}</button>
        </div>
        {product.supplierId && <p className="mt-2 text-[11px] text-neutral-500">Order at least {minimumQuantity} units. Total at this quantity: {money(unitPrice * quantity)}.</p>}
        {added && <p role="status" className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700"><Check size={15}/> Added to your bag. Use the Bag button above to review your items without leaving this page.</p>}
        <div className="mt-6 grid gap-4 rounded-xl border border-neutral-100 bg-[#faf9f8] p-4 sm:grid-cols-2"><div className="flex gap-3"><Truck className="mt-0.5 text-[#c9142d]" size={19}/><div><p className="text-xs font-semibold">Nationwide delivery</p><p className="mt-1 text-[11px] leading-5 text-neutral-500">Delivery is arranged with a delivery partner after ordering.</p></div></div><div className="flex gap-3"><ShieldCheck className="mt-0.5 text-[#c9142d]" size={19}/><div><p className="text-xs font-semibold">Clear delivery pricing</p><p className="mt-1 text-[11px] leading-5 text-neutral-500">Delivery fee is separate and will be communicated before dispatch.</p></div></div></div>
        <section className="mt-7"><h2 className="text-base font-semibold tracking-tight">About this product</h2><div className="mt-3 whitespace-pre-line text-sm leading-7 text-neutral-600">{product.description || "More information about this product will be added soon."}</div></section>
        {product.specifications.length > 0 && <section className="mt-7 border-t border-neutral-100 pt-6"><h2 className="text-base font-semibold tracking-tight">Specifications</h2><dl className="mt-3 divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-100">{product.specifications.map((spec, index) => <div key={`${spec.label}-${index}`} className="grid grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] gap-4 px-4 py-3 text-sm even:bg-neutral-50"><dt className="text-neutral-500">{spec.label}</dt><dd className="font-medium text-neutral-800">{spec.value}</dd></div>)}</dl></section>}
      </div>
    </div>
  );
}
