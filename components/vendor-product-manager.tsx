"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Category = { id: string; name: string };
type Item = { id: string; name: string; price: number; stock_quantity: number; is_published: boolean; created_at: string; product_images: { id: string }[] };
const BUCKET = "velmora-product-images";
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function VendorProductManager({ vendorId }: { vendorId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  async function refresh() {
    const [{ data: rows, error }, { data: cats, error: catError }] = await Promise.all([
      supabase.from("products").select("id,name,price,stock_quantity,is_published,created_at,product_images(id)").eq("vendor_id", vendorId).order("created_at", { ascending: false }),
      supabase.from("categories").select("id,name").eq("is_active", true).order("name"),
    ]);
    if (error) throw error;
    if (catError) throw catError;
    setItems((rows || []) as Item[]);
    setCategories(cats || []);
  }

  useEffect(() => { refresh().catch(e => setNotice(e.message || "Unable to load products.")).finally(() => setLoading(false)); }, [vendorId]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const name = String(form.get("name") || "").trim();
    const price = Number(form.get("price"));
    const stock = Number(form.get("stock"));
    if (name.length < 3 || !Number.isFinite(price) || price <= 0 || !Number.isInteger(stock) || stock < 0) {
      setNotice("Enter a product name, a valid selling price and a valid stock quantity."); return;
    }
    if (files.length < 5) { setNotice("Please upload at least 5 product photos."); return; }
    if (files.length > 10) { setNotice("You can upload a maximum of 10 photos per product."); return; }
    if (files.some(f => !["image/jpeg","image/png","image/webp","image/avif"].includes(f.type) || f.size > 5 * 1024 * 1024)) {
      setNotice("Photos must be JPG, PNG, WebP or AVIF, and each must be 5 MB or smaller."); return;
    }
    setSaving(true); setNotice("");
    let productId: string | undefined;
    const uploaded: string[] = [];
    try {
      const baseSlug = slugify(name) || "vendor-product";
      const { data, error } = await supabase.from("products").insert({
        vendor_id: vendorId,
        name,
        slug: baseSlug + "-" + crypto.randomUUID().slice(0, 8),
        sku: String(form.get("sku") || "").trim() || null,
        category_id: String(form.get("category_id") || "") || null,
        short_description: String(form.get("short_description") || "").trim() || null,
        description: String(form.get("description") || "").trim() || null,
        product_type: "physical",
        price,
        compare_at_price: null,
        currency: "NGN",
        stock_quantity: stock,
        track_inventory: true,
        is_published: false,
        is_featured: false,
        specifications: [],
      }).select("id").single();
      if (error) throw error;
      productId = data.id;
      const imageRows = [];
      for (const [index, file] of files.entries()) {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = productId + "/" + crypto.randomUUID() + "." + ext;
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
        if (uploadError) throw uploadError;
        uploaded.push(path);
        imageRows.push({ product_id: productId, storage_path: path, alt_text: name + " - image " + (index + 1), sort_order: index });
      }
      const { error: imageError } = await supabase.from("product_images").insert(imageRows);
      if (imageError) throw imageError;
      setFiles([]);
      formElement.reset();
      setNotice("Product submitted. It is saved as pending review and will not appear publicly until Velmora approves it.");
      await refresh();
    } catch (error) {
      if (uploaded.length) await supabase.storage.from(BUCKET).remove(uploaded);
      if (productId) await supabase.from("products").delete().eq("id", productId);
      setNotice(error instanceof Error ? error.message : "Unable to submit this product.");
    } finally { setSaving(false); }
  }

  return <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-7">
    <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">YOUR CATALOGUE</p><h2 className="mt-2 text-xl font-semibold">Products</h2><p className="mt-1 text-sm text-neutral-500">Submit products for review. Velmora approval is required before they become visible to shoppers.</p></div>
    {notice && <p role="status" className="mt-4 rounded-lg bg-neutral-50 p-3 text-sm text-neutral-700">{notice}</p>}
    <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
      <label className="text-xs font-semibold sm:col-span-2">Product name<input name="name" required minLength={3} maxLength={160} className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm font-normal" placeholder="Enter product name"/></label>
      <label className="text-xs font-semibold">Selling price (₦)<input name="price" required type="number" min="1" step="0.01" className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm font-normal"/></label>
      <label className="text-xs font-semibold">Available stock<input name="stock" required type="number" min="0" step="1" className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm font-normal"/></label>
      <label className="text-xs font-semibold">SKU (optional)<input name="sku" maxLength={80} className="mt-2 h-11 w-full rounded-lg border border-neutral-300 px-3 text-sm font-normal"/></label>
      <label className="text-xs font-semibold">Category<select name="category_id" className="mt-2 h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm font-normal"><option value="">Choose a category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="text-xs font-semibold sm:col-span-2">Short description<textarea name="short_description" rows={2} maxLength={300} className="mt-2 w-full rounded-lg border border-neutral-300 p-3 text-sm font-normal"/></label>
      <label className="text-xs font-semibold sm:col-span-2">Full description<textarea name="description" rows={4} maxLength={5000} className="mt-2 w-full rounded-lg border border-neutral-300 p-3 text-sm font-normal"/></label>
      <label className="text-xs font-semibold sm:col-span-2">Product photos (5–10 required)<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={e=>setFiles(Array.from(e.target.files||[]))} className="mt-2 block w-full rounded-lg border border-neutral-300 p-3 text-sm font-normal"/><span className="mt-1 block text-[11px] font-normal text-neutral-500">{files.length} photo(s) selected. Each photo must be 5 MB or smaller.</span></label>
      <div className="sm:col-span-2 flex justify-end"><button disabled={saving} className="rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{saving?"Submitting...":"Submit product for review"}</button></div>
    </form>
    <div className="mt-8 border-t border-neutral-100 pt-6"><h3 className="font-semibold">Your submitted products</h3>
      {loading?<p className="mt-3 text-sm text-neutral-500">Loading products…</p>:items.length===0?<p className="mt-3 rounded-lg bg-neutral-50 p-4 text-sm text-neutral-500">You have not submitted any products yet.</p>:<div className="mt-3 divide-y divide-neutral-100">{items.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold">{item.name}</p><p className="mt-1 text-xs text-neutral-500">₦{Number(item.price).toLocaleString("en-NG")} · {item.stock_quantity} in stock · {item.product_images?.length||0} photos</p></div><span className={item.is_published?"rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700":"rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800"}>{item.is_published?"Approved & published":"Pending admin review"}</span></div>)}</div>}
    </div>
  </section>;
}
