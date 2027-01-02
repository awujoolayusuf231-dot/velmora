"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, ShieldCheck, Truck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Variant = { id: string; name: string; price: number | null; stock_quantity: number; is_active: boolean };
type Product = { id: string; name: string; price: number; product_type: string; stock_quantity: number; track_inventory: boolean; supplier_id: string | null; minimum_order_quantity: number; product_variants: Variant[] };
type Line = { key: string; product: Product; variant?: Variant; quantity: number; price: number };
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

export function CheckoutForm({ email, initialName, initialPhone }: { email: string; initialName: string; initialPhone: string }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const submissionLock = useRef(false);
  const [error, setError] = useState("");
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [landmark, setLandmark] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const parsed = JSON.parse(window.localStorage.getItem("velmora-cart") || "{}");
        const safe: Record<string, number> = {};
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          for (const [key, quantity] of Object.entries(parsed)) {
            if (typeof quantity === "number" && Number.isInteger(quantity) && quantity > 0 && quantity <= 50) safe[key] = quantity;
          }
        }
        if (!active) return;
        setCart(safe);
        const ids = [...new Set(Object.keys(safe).map((key) => key.split("::")[0]).filter(Boolean))];
        if (!ids.length) { setProducts([]); return; }
        const { data, error: queryError } = await supabase
          .from("products")
          .select("id,name,price,product_type,stock_quantity,track_inventory,supplier_id,minimum_order_quantity,product_variants(id,name,price,stock_quantity,is_active)")
          .in("id", ids)
          .eq("is_published", true);
        if (queryError) throw queryError;
        if (active) setProducts((data || []).map((item) => ({
          ...item,
          price: Number(item.price),
          product_variants: (item.product_variants || []).filter((v) => v.is_active).map((v) => ({ ...v, price: v.price == null ? null : Number(v.price) })),
        })));
      } catch {
        if (active) setError("We could not load your bag. Please return to the store and try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [supabase]);

  const lines: Line[] = Object.entries(cart).flatMap(([key, quantity]) => {
    const [productId, variantId] = key.split("::");
    const product = products.find((item) => item.id === productId);
    if (!product) return [];
    const variant = variantId ? product.product_variants.find((item) => item.id === variantId) : undefined;
    return [{ key, product, variant, quantity, price: variant?.price ?? product.price }];
  });
  const invalidCount = Object.keys(cart).length - lines.length;
  const hasPhysical = lines.some((line) => line.product.product_type === "physical");
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const optionErrors = lines.filter((line) => (line.product.product_variants.length > 0 && !line.variant) || (line.product.track_inventory && ((line.variant?.stock_quantity ?? line.product.stock_quantity) < line.quantity)) || (Boolean(line.product.supplier_id) && line.quantity < Math.max(1, line.product.minimum_order_quantity || 1)));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (submissionLock.current) return;
    if (!lines.length || invalidCount || optionErrors.length) {
      const belowMinimum = lines.find((line) => line.product.supplier_id && line.quantity < line.product.minimum_order_quantity);
      setError(belowMinimum ? `The minimum order for ${belowMinimum.product.name} is ${belowMinimum.product.minimum_order_quantity} units.` : "Some items in your bag are unavailable or need a valid option. Return to your bag and update it.");
      return;
    }
    if (!name.trim() || !phone.trim() || (hasPhysical && (!address.trim() || !city.trim() || !state.trim()))) {
      setError("Complete the required customer and delivery details.");
      return;
    }
    submissionLock.current = true;
    setBusy(true);
    try {
      const { data, error: orderError } = await supabase.rpc("create_velmora_order", {
        p_items: lines.map((line) => ({ product_id: line.product.id, variant_id: line.variant?.id || null, quantity: line.quantity })),
        p_customer_name: name.trim(),
        p_customer_phone: phone.trim(),
        p_delivery_address: hasPhysical ? { address_line: address.trim(), city: city.trim(), state: state.trim(), landmark: landmark.trim() || null, country: "Nigeria" } : {},
        p_customer_note: note.trim() || null,
      });
      if (orderError) throw orderError;
      const order = data as { id?: string; order_number?: string };
      if (!order?.id) throw new Error("Your order was not confirmed. Please check your account before trying again.");
      window.localStorage.removeItem("velmora-cart");
      window.dispatchEvent(new Event("velmora-cart-updated"));
      // The order is already safely created at this point. A payment gateway
      // outage must not send the customer back through checkout and create a
      // second order; keep the order and let them retry payment from its page.
      try {
        const { data: paymentData, error: paymentError } = await supabase.functions.invoke("velmora-payments", {
          body: { action: "initialize", order_id: order.id },
        });
        if (paymentError) throw paymentError;
        if (paymentData?.error) throw new Error(String(paymentData.error));
        if (!paymentData?.authorization_url || typeof paymentData.authorization_url !== "string") {
          throw new Error("Paystack did not return a secure checkout link.");
        }
        window.location.assign(paymentData.authorization_url);
        return;
      } catch {
        router.replace(`/order-confirmation/${order.id}?payment=not-started`);
        router.refresh();
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not place your order. Please try again.");
    } finally {
      submissionLock.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#faf8f7] px-4 py-7 text-[#171719] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="app-floating-header flex items-center justify-between"><Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600"><ArrowLeft size={15}/> Continue shopping</Link></header>
        <div className="mt-10"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Secure checkout</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Complete your order</h1><p className="mt-2 text-sm text-neutral-500">Your prices are confirmed against Velmora's live catalogue when the order is placed.</p></div>
        {loading ? <div className="py-20 text-center text-sm text-neutral-500">Loading your bag…</div> : !lines.length ? <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-8 text-center"><h2 className="text-xl font-semibold">Your bag is empty</h2><p className="mt-2 text-sm text-neutral-500">Add a product before proceeding to checkout.</p><Link href="/#shop" className="mt-5 inline-flex bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white">Explore products</Link></section> : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
            <form onSubmit={submit} className="space-y-6">
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
                <h2 className="text-lg font-semibold">Customer details</h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold">Full name *<input required autoComplete="name" value={name} onChange={(e)=>setName(e.target.value)} className="mt-2 h-12 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label>
                  <label className="text-xs font-semibold">Phone number *<input required type="tel" autoComplete="tel" value={phone} onChange={(e)=>setPhone(e.target.value)} className="mt-2 h-12 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label>
                  <label className="text-xs font-semibold sm:col-span-2">Email address<input readOnly value={email} className="mt-2 h-12 w-full border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-500"/></label>
                </div>
              </section>
              {hasPhysical && <section className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
                <h2 className="text-lg font-semibold">Delivery address</h2><p className="mt-1 text-xs text-neutral-500">For physical products. Your delivery fee is handled separately and is not added to the product total below.</p><div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs leading-6 text-neutral-700"><p className="font-bold text-neutral-900">Velmora delivery rates</p><p><strong>Within Ibadan:</strong> Free delivery.</p><p><strong>Other locations in Oyo State:</strong> ₦3,000–₦6,000, depending on parcel weight and delivery location. We confirm the exact fee before dispatch.</p><p><strong>Outside Oyo State:</strong> Delivery cost will be discussed with a logistics or dispatch partner and communicated for your approval before dispatch.</p><p className="mt-2 text-neutral-500">No delivery fee is charged in this checkout. We will confirm the arrangement with you first.</p></div>
                <div className="mt-5 space-y-4">
                  <label className="block text-xs font-semibold">Street address *<textarea required rows={3} autoComplete="street-address" value={address} onChange={(e)=>setAddress(e.target.value)} className="mt-2 w-full border border-neutral-300 p-3 text-sm outline-none focus:border-[#c9142d]" placeholder="House number, street and area"/></label>
                  <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold">City / town *<input required autoComplete="address-level2" value={city} onChange={(e)=>setCity(e.target.value)} className="mt-2 h-12 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label><label className="text-xs font-semibold">State *<input required autoComplete="address-level1" value={state} onChange={(e)=>setState(e.target.value)} className="mt-2 h-12 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label></div>
                  <label className="block text-xs font-semibold">Nearby landmark (optional)<input value={landmark} onChange={(e)=>setLandmark(e.target.value)} className="mt-2 h-12 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label>
                </div>
              </section>}
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8"><h2 className="text-lg font-semibold">Additional note <span className="font-normal text-neutral-400">(optional)</span></h2><textarea rows={3} value={note} onChange={(e)=>setNote(e.target.value)} className="mt-4 w-full border border-neutral-300 p-3 text-sm outline-none focus:border-[#c9142d]" placeholder="Any information we should know about this order?"/></section>
              {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</p>}
              <button disabled={busy || !!invalidCount || !!optionErrors.length} className="flex h-13 w-full items-center justify-center gap-2 bg-[#c9142d] px-6 py-4 text-sm font-semibold text-white transition hover:bg-[#a80e25] disabled:opacity-50">{busy ? <><LoaderCircle className="animate-spin" size={18}/> Placing order…</> : "Place order"}</button>
              <p className="text-center text-[11px] text-neutral-500">You will be redirected to Paystack to complete your payment securely.</p>
            </form>
            <aside className="h-fit rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7">
              <h2 className="text-lg font-semibold">Order summary</h2>
              <div className="mt-5 space-y-4">{lines.map((line)=><div key={line.key} className="flex justify-between gap-3 text-sm"><div className="min-w-0"><p className="font-medium">{line.product.name}</p>{line.variant && <p className="mt-1 text-xs text-neutral-500">{line.variant.name}</p>}<p className="mt-1 text-xs text-neutral-500">Qty: {line.quantity}{line.product.supplier_id?` · MOQ ${line.product.minimum_order_quantity}`:""}</p></div><strong className="shrink-0">{money(line.price*line.quantity)}</strong></div>)}</div>
              <div className="my-5 border-t border-neutral-200 pt-5"><div className="flex justify-between text-sm"><span className="text-neutral-500">Subtotal</span><strong>{money(subtotal)}</strong></div><div className="mt-3 flex justify-between text-sm"><span className="text-neutral-500">Delivery</span><strong>To be arranged</strong></div><div className="mt-4 flex justify-between border-t border-neutral-200 pt-4 text-base"><strong>Order total</strong><strong className="text-[#c9142d]">{money(subtotal)}</strong></div></div>
              <div className="flex gap-3 rounded-xl bg-[#fff4f3] p-4"><Truck className="mt-0.5 shrink-0 text-[#c9142d]" size={18}/><p className="text-xs leading-5 text-neutral-700"><strong className="text-[#c9142d]">Delivery fee is not included.</strong> Ibadan: free. Other Oyo State locations: ₦3,000–₦6,000 depending on weight. Inter-state: negotiated with the logistics partner. We will confirm the applicable fee with you before dispatch.</p></div>
              <p className="mt-4 flex items-center gap-2 text-[11px] text-neutral-500"><ShieldCheck size={15}/> Your order is linked to your signed-in account.</p>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
