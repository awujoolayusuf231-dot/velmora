"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus, ShoppingBag, Truck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type BagVariant = {
  id: string;
  name: string;
  sku: string | null;
  price: number | null;
  stock_quantity: number;
};
type BagProduct = {
  id: string;
  name: string;
  price: number;
  product_images: { storage_path: string; sort_order: number }[];
  product_variants: BagVariant[];
  image: string;
};

const BUCKET = "velmora-product-images";
const money = (amount: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);

export function BagWidget() {
  const supabase = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [products, setProducts] = useState<BagProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  function readCart() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem("velmora-cart") || "{}");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const safe: Record<string, number> = {};
        for (const [key, quantity] of Object.entries(parsed)) {
          if (typeof quantity === "number" && Number.isInteger(quantity) && quantity > 0) safe[key] = quantity;
        }
        setCart(safe);
      } else {
        setCart({});
      }
    } catch {
      setCart({});
    }
  }

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    readCart();
    const sync = () => readCart();
    window.addEventListener("storage", sync);
    window.addEventListener("velmora-cart-updated", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("velmora-cart-updated", sync);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const ids = [...new Set(Object.keys(cart).map((key) => key.split("::")[0]).filter(Boolean))];
    if (!ids.length) {
      setProducts([]);
      setLoadError("");
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setLoadError("");

    void (async () => {
      try {
        const { data, error } = await supabase
          .from("products")
          .select("id,name,price,product_images(storage_path,sort_order),product_variants(id,name,sku,price,stock_quantity)")
          .in("id", ids)
          .eq("is_published", true);

        if (!active) return;
        if (error) {
          setLoadError("Your bag could not be loaded. Please try again.");
          setProducts([]);
          return;
        }

        const mapped = (data || []).map((product) => {
          const firstImage = [...(product.product_images || [])].sort((a, b) => a.sort_order - b.sort_order)[0];
          return {
            ...product,
            price: Number(product.price),
            product_variants: (product.product_variants || []).map((variant) => ({
              ...variant,
              price: variant.price == null ? null : Number(variant.price),
            })),
            image: firstImage
              ? supabase.storage.from(BUCKET).getPublicUrl(firstImage.storage_path).data.publicUrl
              : "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=300&q=75",
          };
        });
        setProducts(mapped);
      } catch {
        if (active) setLoadError("Your bag could not be loaded. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => { active = false; };
  }, [open, cart, supabase]);

  const lines = Object.entries(cart).map(([lineKey, quantity]) => {
    const [productId, variantId] = lineKey.split("::");
    const product = products.find((item) => item.id === productId);
    const variant = variantId ? product?.product_variants.find((item) => item.id === variantId) : undefined;
    const variantMissing = Boolean(variantId && !variant);
    const unitPrice = variant?.price ?? product?.price ?? 0;
    return { lineKey, quantity, product, variant, variantMissing, unitPrice };
  });

  const itemCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const subtotal = lines.reduce((total, line) => total + (line.product && !line.variantMissing ? line.unitPrice * line.quantity : 0), 0);

  function changeQuantity(lineKey: string, delta: number) {
    setCart((current) => {
      const next = { ...current };
      const quantity = (next[lineKey] || 0) + delta;
      if (quantity <= 0) delete next[lineKey];
      else next[lineKey] = quantity;
      window.localStorage.setItem("velmora-cart", JSON.stringify(next));
      return next;
    });
    window.dispatchEvent(new Event("velmora-cart-updated"));
  }

  function removeLine(lineKey: string) {
    setCart((current) => {
      const next = { ...current };
      delete next[lineKey];
      window.localStorage.setItem("velmora-cart", JSON.stringify(next));
      return next;
    });
    window.dispatchEvent(new Event("velmora-cart-updated"));
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open shopping bag, ${itemCount} items`}
        className="relative inline-flex h-10 items-center gap-2 border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-800 transition hover:border-[#c9142d] hover:text-[#c9142d]"
      >
        <ShoppingBag size={18}/>
        <span className="hidden sm:inline">Bag</span>
        <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-[#c9142d] px-1 text-[10px] font-bold text-white">{itemCount}</span>
      </button>

      {open && portalReady && createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-end bg-black/50" onClick={() => setOpen(false)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Your shopping bag"
            onClick={(event) => event.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Your selection</p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight">Your bag <span className="text-sm font-normal text-neutral-400">({itemCount})</span></h2>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close bag" className="grid h-10 w-10 place-items-center rounded-full border border-neutral-200"><X size={19}/></button>
            </div>

            {loading ? (
              <div className="flex flex-1 items-center justify-center text-sm text-neutral-500">Loading your bag…</div>
            ) : loadError ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <p className="text-sm text-neutral-600">{loadError}</p>
                <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-[#c9142d]">Close and try again</button>
              </div>
            ) : lines.length ? (
              <>
                <div className="flex-1 py-3">
                  {lines.map((line) => (
                    <div key={line.lineKey} className="grid grid-cols-[76px_1fr_24px] gap-3 border-b border-neutral-100 py-4">
                      <div className="relative h-24 overflow-hidden bg-neutral-100">
                        {line.product && <Image src={line.product.image} alt={line.product.name} fill sizes="76px" className="object-cover"/>}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-5">{line.product?.name || "Product unavailable"}</p>
                        {line.variant && <p className="mt-1 text-xs text-neutral-500">Option: {line.variant.name}</p>}
                        {line.variantMissing && <p className="mt-1 text-xs text-red-600">This option is no longer available. Remove it to continue.</p>}
                        {!line.variantMissing && line.product && <p className="mt-2 text-sm font-semibold text-[#c9142d]">{money(line.unitPrice)}</p>}
                        <div className="mt-3 inline-flex h-8 items-center border border-neutral-200">
                          <button type="button" onClick={() => changeQuantity(line.lineKey, -1)} aria-label="Decrease quantity" className="grid h-7 w-8 place-items-center"><Minus size={13}/></button>
                          <span className="w-7 text-center text-xs">{line.quantity}</span>
                          <button type="button" onClick={() => changeQuantity(line.lineKey, 1)} aria-label="Increase quantity" className="grid h-7 w-8 place-items-center"><Plus size={13}/></button>
                        </div>
                      </div>
                      <button type="button" onClick={() => removeLine(line.lineKey)} aria-label="Remove item" className="grid h-7 w-7 place-items-center text-neutral-400 hover:text-[#c9142d]"><X size={15}/></button>
                    </div>
                  ))}
                </div>
                <div className="border-t border-neutral-200 pt-5">
                  <div className="mb-4 flex items-center justify-between text-sm"><span className="text-neutral-500">Subtotal</span><strong>{money(subtotal)}</strong></div>
                  <div className="mb-5 flex gap-3 bg-[#fff4f3] p-4 text-[#c9142d]">
                    <Truck className="mt-0.5 shrink-0" size={18}/>
                    <p className="text-xs leading-5 text-neutral-700"><strong className="text-[#c9142d]">Delivery fee is separate.</strong> The delivery partner will communicate the delivery charge before dispatch.</p>
                  </div>
                  {lines.some((line) => !line.product || line.variantMissing) ? <button type="button" disabled className="h-12 w-full cursor-not-allowed bg-neutral-300 px-5 text-sm font-semibold text-neutral-600">Resolve unavailable items first</button> : <Link href="/checkout" onClick={() => setOpen(false)} className="flex h-12 w-full items-center justify-center bg-[#c9142d] px-5 text-sm font-semibold text-white transition hover:bg-[#a80e25]">Continue to checkout</Link>}
                  <p className="mt-3 text-center text-[10px] text-neutral-400">Order totals are confirmed securely at checkout. Pay securely with Paystack to complete your order.</p>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <ShoppingBag size={34} className="text-[#c9142d]"/>
                <h3 className="mt-4 text-lg font-semibold">Your bag is empty</h3>
                <p className="mt-2 max-w-xs text-sm leading-6 text-neutral-500">Explore the store and add something useful for your everyday.</p>
                <button type="button" onClick={() => setOpen(false)} className="mt-5 bg-[#c9142d] px-5 py-3 text-xs font-semibold text-white">Continue shopping</button>
              </div>
            )}
          </aside>
        </div>,
        document.body
      )}
    </>
  );
}
