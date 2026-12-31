"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, ImagePlus, PackagePlus, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";

type Category = { id: string; name: string };
type ProductImage = { id: string; storage_path: string; alt_text: string | null; sort_order: number };
type ProductVariant = { id: string; product_id: string; name: string; sku: string | null; options: Record<string, unknown>; price: number | null; stock_quantity: number; is_active: boolean };
type VariantDraft = { id?: string; name: string; sku: string; optionsText: string; price: string; stockQuantity: string; isActive: boolean };
type Product = {
  id: string; vendor_id?: string | null; category_id: string | null; name: string; slug: string; sku: string | null;
  short_description: string | null; description: string | null; product_type: "physical" | "digital";
  price: number; compare_at_price: number | null; stock_quantity: number; track_inventory: boolean;
  is_published: boolean; is_featured: boolean; seo_title: string | null; seo_description: string | null;
  specifications: { label: string; value: string }[]; product_images: ProductImage[]; product_variants: ProductVariant[]; categories: { name: string } | null;
};

const BUCKET = "velmora-product-images";
const money = (amount: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function ProductManager({ initialProducts, categories: initialCategories }: { initialProducts: Product[]; categories: Category[] }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([]);

  const visibleProducts = products.filter((p) => (p.name + " " + (p.sku || "")).toLowerCase().includes(search.toLowerCase()));
  const openNew = () => { setEditing(null); setImageFiles([]); setVariantDrafts([]); setNotice(""); setFormOpen(true); };
  const openEdit = (product: Product) => {
    setEditing(product);
    setImageFiles([]);
    setVariantDrafts((product.product_variants || []).map((variant) => ({
      id: variant.id, name: variant.name, sku: variant.sku || "",
      optionsText: JSON.stringify(variant.options || {}, null, 2),
      price: variant.price == null ? "" : String(variant.price),
      stockQuantity: String(variant.stock_quantity), isActive: variant.is_active,
    })));
    setFormOpen(true);
  };

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const price = Number(form.get("price"));
    const stock = Number(form.get("stock_quantity") || 0);
    if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      setNotice("Enter a valid product name, price and stock quantity.");
      return;
    }
    let specifications: { label: string; value: string }[] = [];
    const rawSpecifications = String(form.get("specifications") || "").trim();
    if (rawSpecifications) {
      try {
        const parsed: unknown = JSON.parse(rawSpecifications);
        if (!Array.isArray(parsed) || parsed.some((item) => !item || typeof item !== "object" || typeof (item as { label?: unknown }).label !== "string" || typeof (item as { value?: unknown }).value !== "string" || !(item as { label: string }).label.trim() || !(item as { value: string }).value.trim())) throw new Error("Specifications must be a JSON array of label/value pairs.");
        specifications = parsed as { label: string; value: string }[];
      } catch {
        setNotice('Specifications must be valid JSON, e.g. [{"label":"Material","value":"Aluminium"}].');
        return;
      }
    }
    const populatedVariants = variantDrafts.filter((variant) => variant.name.trim() || variant.sku.trim() || variant.optionsText.trim() || variant.price.trim());
    const validatedVariants: { id?: string; name: string; sku: string | null; options: Record<string, unknown>; price: number | null; stock_quantity: number; is_active: boolean }[] = [];
    for (const variant of populatedVariants) {
      const variantName = variant.name.trim();
      const variantStock = Number(variant.stockQuantity);
      const variantPrice = variant.price.trim() ? Number(variant.price) : null;
      if (!variantName || !Number.isInteger(variantStock) || variantStock < 0 || (variantPrice !== null && (!Number.isFinite(variantPrice) || variantPrice < 0))) {
        setNotice("Each variant needs a name, a valid stock quantity, and a non-negative optional price.");
        return;
      }
      let options: Record<string, unknown> = {};
      if (variant.optionsText.trim()) {
        try {
          const parsed: unknown = JSON.parse(variant.optionsText);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Options must be a JSON object.");
          options = parsed as Record<string, unknown>;
        } catch {
          setNotice("Variant options must be valid JSON, for example: {\"Color\":\"Black\",\"Size\":\"Large\"}.");
          return;
        }
      }
      validatedVariants.push({ id: variant.id, name: variantName, sku: variant.sku.trim() || null, options, price: variantPrice, stock_quantity: variantStock, is_active: variant.isActive });
    }
    const currentImageCount = editing?.product_images?.length || 0;
    if (currentImageCount + imageFiles.length < 5) {
      setNotice(`Every product needs at least 5 product photos. This product has ${currentImageCount} saved; add ${Math.max(0, 5 - currentImageCount)} more before saving.`);
      return;
    }
    const invalidImage = imageFiles.find((file) => !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalidImage) {
      setNotice("Each product photo must be JPG, PNG, WebP or AVIF and 5 MB or smaller.");
      return;
    }
    setBusy(true); setNotice("");
    const payload = {
      name, slug: slugify(String(form.get("slug") || name)), sku: String(form.get("sku") || "").trim() || null,
      category_id: String(form.get("category_id") || "") || null,
      short_description: String(form.get("short_description") || "").trim() || null,
      description: String(form.get("description") || "").trim() || null,
      product_type: String(form.get("product_type") || "physical") as "physical" | "digital",
      price, compare_at_price: String(form.get("compare_at_price") || "") ? Number(form.get("compare_at_price")) : null,
      stock_quantity: stock, track_inventory: form.get("track_inventory") === "on", specifications,
      is_published: form.get("is_published") === "on", is_featured: form.get("is_featured") === "on",
      seo_title: String(form.get("seo_title") || "").trim() || null,
      seo_description: String(form.get("seo_description") || "").trim() || null,
      updated_at: new Date().toISOString(),
    };
    try {
      let productId = editing?.id;
      if (editing) {
        const { error } = await supabase.from("products").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("products").insert(payload).select("id").single();
        if (error) throw error;
        productId = data.id;
      }

      if (productId) {
        const retainedVariantIds = new Set(validatedVariants.flatMap((variant) => variant.id ? [variant.id] : []));
        for (const existing of editing?.product_variants || []) {
          if (!retainedVariantIds.has(existing.id) && existing.is_active) {
            const { error } = await supabase.from("product_variants").update({ is_active: false }).eq("id", existing.id).eq("product_id", productId);
            if (error) throw error;
          }
        }
        for (const variant of validatedVariants) {
          const variantPayload = {
            product_id: productId, name: variant.name, sku: variant.sku,
            options: variant.options, price: variant.price,
            stock_quantity: variant.stock_quantity, is_active: variant.is_active,
          };
          if (variant.id) {
            const { error } = await supabase.from("product_variants").update(variantPayload).eq("id", variant.id).eq("product_id", productId);
            if (error) throw error;
          } else {
            const { error } = await supabase.from("product_variants").insert(variantPayload);
            if (error) throw error;
          }
        }
      }

      if (imageFiles.length > 0 && productId) {
        const uploadedPaths: string[] = [];
        try {
          const imageRows = [];
          for (const [index, file] of imageFiles.entries()) {
            const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
            const path = `${productId}/${crypto.randomUUID()}.${extension}`;
            const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
              contentType: file.type,
              cacheControl: "3600",
              upsert: false,
            });
            if (uploadError) throw uploadError;
            uploadedPaths.push(path);
            imageRows.push({
              product_id: productId,
              storage_path: path,
              alt_text: `${name} - image ${(editing?.product_images.length || 0) + index + 1}`,
              sort_order: (editing?.product_images.length || 0) + index,
            });
          }
          const { error: imageError } = await supabase.from("product_images").insert(imageRows);
          if (imageError) throw imageError;
        } catch (uploadError) {
          if (uploadedPaths.length) await supabase.storage.from(BUCKET).remove(uploadedPaths);
          throw uploadError;
        }
      }

      setNotice(editing ? "Product updated successfully." : "Product created successfully.");
      setFormOpen(false); setEditing(null); setImageFiles([]); setVariantDrafts([]);
      await refreshProducts();
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to save this product.");
    } finally { setBusy(false); }
  }

  async function refreshProducts() {
    const { data, error } = await supabase.from("products")
      .select("*, categories(name), product_images(id,storage_path,alt_text,sort_order), product_variants(id,product_id,name,sku,options,price,stock_quantity,is_active)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    setProducts((data || []) as Product[]);
  }

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    setBusy(true); setNotice("");
    try {
      const { data, error } = await supabase.from("categories").insert({
        name, slug: slugify(name), is_active: true,
      }).select("id,name").single();
      if (error) throw error;
      setCategories((current) => [...current, data as Category]);
      setNewCategory("");
      setNotice("Category added.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not add category."); }
    finally { setBusy(false); }
  }

  async function togglePublished(product: Product) {
    const imageCount = product.product_images?.length || 0;
    if (!product.is_published && imageCount < 5) {
      setNotice(`This product has ${imageCount} saved photo(s). Add ${5 - imageCount} more photo(s) before publishing.`);
      return;
    }
    setBusy(true); setNotice("");
    try {
      const { data, error } = await supabase.from("products")
        .update({ is_published: !product.is_published, updated_at: new Date().toISOString() })
        .eq("id", product.id)
        .select("id,is_published")
        .single();
      if (error) throw error;
      setProducts((current) => current.map((p) => p.id === product.id ? { ...p, is_published: data.is_published } : p));
      setNotice(data.is_published ? "Product published successfully." : "Product unpublished successfully.");
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update product publishing status. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function archiveProduct(product: Product) {
    if (!window.confirm(`Unpublish “${product.name}” and remove it from the active catalogue?`)) return;
    setBusy(true); setNotice("");
    const { error } = await supabase.from("products").update({ is_published: false, is_featured: false, updated_at: new Date().toISOString() }).eq("id", product.id);
    if (error) setNotice(error.message);
    else { setProducts((current) => current.map((p) => p.id === product.id ? { ...p, is_published: false, is_featured: false } : p)); setNotice("Product unpublished. Its order history and record were preserved."); }
    setBusy(false);
  }

  return (
    <main className="min-h-screen bg-[#f7f6f5] px-4 py-7 text-[#171719] sm:px-8 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/admin" className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#c9142d]"><ArrowLeft size={14}/> Admin overview</Link>
            <p className="mt-5 text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Catalogue control</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Products</h1>
            <p className="mt-1 text-sm text-neutral-500">Create, update and publish your Velmora catalogue.</p>
          </div>
          <button onClick={openNew} className="inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white hover:bg-[#a90f25]"><PackagePlus size={17}/> Add product</button>
        </header>

        {notice && <div role="status" className="mt-6 rounded-xl border border-red-100 bg-white px-4 py-3 text-sm text-neutral-700">{notice}</div>}

        <section className="mt-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-neutral-200 bg-white p-5"><p className="text-xs text-neutral-500">All products</p><p className="mt-2 text-2xl font-semibold">{products.length}</p></div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-5"><p className="text-xs text-neutral-500">Published</p><p className="mt-2 text-2xl font-semibold">{products.filter(p=>p.is_published).length}</p></div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-5"><p className="text-xs text-neutral-500">Categories</p><p className="mt-2 text-2xl font-semibold">{categories.length}</p></div>
        </section>

        <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Your catalogue</h2>
            <label className="flex h-10 w-full max-w-xs items-center gap-2 rounded-lg border border-neutral-200 px-3 text-neutral-400"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products or SKU" className="w-full text-sm text-neutral-800 outline-none"/></label>
          </div>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="border-b border-neutral-100 text-xs text-neutral-400"><th className="pb-3 font-medium">Product</th><th className="pb-3 font-medium">Category</th><th className="pb-3 font-medium">Price</th><th className="pb-3 font-medium">Stock</th><th className="pb-3 font-medium">Status</th><th className="pb-3 text-right font-medium">Actions</th></tr></thead>
              <tbody>
                {visibleProducts.map(product => {
                  const firstImage = product.product_images?.slice().sort((a,b)=>a.sort_order-b.sort_order)[0];
                  const imageUrl = firstImage ? supabase.storage.from(BUCKET).getPublicUrl(firstImage.storage_path).data.publicUrl : null;
                  return <tr key={product.id} className="border-b border-neutral-100 last:border-0">
                    <td className="py-4"><div className="flex items-center gap-3">
                      <div className="relative h-14 w-12 overflow-hidden rounded-lg bg-neutral-100">{imageUrl ? <Image src={imageUrl} alt={firstImage?.alt_text || product.name} fill sizes="48px" className="object-cover"/> : <div className="grid h-full place-items-center text-neutral-300"><ImagePlus size={18}/></div>}</div>
                      <div><p className="font-semibold">{product.name}</p><p className="mt-1 text-xs text-neutral-400">{product.sku || product.slug}</p><p className={`mt-1 text-[10px] font-semibold ${product.vendor_id ? "text-[#c9142d]" : "text-neutral-400"}`}>{product.vendor_id ? "Vendor submission · review required" : "Velmora catalogue"}</p><p className={`mt-1 text-[10px] font-medium ${product.product_images.length >= 5 ? "text-emerald-700" : "text-red-600"}`}>{product.product_images.length} product photo(s) · 5 minimum</p></div>
                    </div></td>
                    <td className="py-4 text-neutral-500">{product.categories?.name || "Uncategorised"}</td>
                    <td className="py-4 font-medium">{money(Number(product.price))}</td>
                    <td className="py-4 text-neutral-500">{product.track_inventory ? product.stock_quantity : "Not tracked"}</td>
                    <td className="py-4"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${product.is_published ? "bg-green-50 text-green-700" : "bg-neutral-100 text-neutral-500"}`}>{product.is_published ? "Published" : "Draft"}</span></td>
                    <td className="py-4"><div className="flex justify-end gap-2">
                      <button disabled={busy} onClick={()=>togglePublished(product)} className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold hover:border-[#c9142d]">{product.is_published ? "Unpublish" : "Publish"}</button>
                      <button disabled={busy} onClick={()=>openEdit(product)} aria-label={`Edit ${product.name}`} className="rounded-lg border border-neutral-200 p-2 hover:text-[#c9142d]"><Pencil size={15}/></button>
                      <button disabled={busy || !product.is_published} onClick={()=>archiveProduct(product)} aria-label={`Archive ${product.name}`} className="rounded-lg border border-neutral-200 p-2 text-neutral-500 hover:text-[#c9142d]"><Trash2 size={15}/></button>
                    </div></td>
                  </tr>;
                })}
                {visibleProducts.length===0 && <tr><td colSpan={6} className="py-12 text-center text-sm text-neutral-400">No products found. Add your first product to start building the catalogue.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
          <h2 className="font-semibold">Product categories</h2>
          <div className="mt-3 flex flex-wrap gap-2">{categories.map(category=><span key={category.id} className="rounded-full bg-neutral-100 px-3 py-1.5 text-xs text-neutral-600">{category.name}</span>)}</div>
          <form onSubmit={addCategory} className="mt-4 flex max-w-md gap-2">
            <input value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="New category name" className="h-11 min-w-0 flex-1 rounded-lg border border-neutral-200 px-3 text-sm outline-none focus:border-[#c9142d]"/>
            <button disabled={busy || !newCategory.trim()} className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-4 text-sm font-semibold disabled:opacity-40"><Plus size={15}/> Add</button>
          </form>
        </section>
      </div>

      {formOpen && <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 py-8 sm:p-8">
        <section className="w-full max-w-3xl rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
          <div className="flex items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#c9142d]">{editing ? "Edit catalogue item" : "New catalogue item"}</p><h2 className="mt-1 text-xl font-semibold">{editing ? "Update product" : "Add a product"}</h2></div><button onClick={()=>setFormOpen(false)} aria-label="Close form" className="rounded-full border border-neutral-200 p-2"><X size={18}/></button></div>
          <form onSubmit={saveProduct} className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-neutral-600 sm:col-span-2">Product name<input name="name" required defaultValue={editing?.name || ""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal outline-none focus:border-[#c9142d]"/></label>
            <label className="text-xs font-semibold text-neutral-600">URL slug<input name="slug" defaultValue={editing?.slug || ""} placeholder="Generated from product name" className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal outline-none"/></label>
            <label className="text-xs font-semibold text-neutral-600">SKU (optional)<input name="sku" defaultValue={editing?.sku || ""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal outline-none"/></label>
            <label className="text-xs font-semibold text-neutral-600">Product category<select name="category_id" required defaultValue={editing?.category_id || ""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm font-normal"><option value="" disabled>Select a category</option>{categories.filter(c => c.id).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><span className="mt-1 block text-[10px] font-normal text-neutral-400">Choose the collection where customers will find this product.</span></label>
            <label className="text-xs font-semibold text-neutral-600">Product type<select name="product_type" defaultValue={editing?.product_type || "physical"} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm font-normal"><option value="physical">Physical product</option><option value="digital">Digital product</option></select></label>
            <label className="text-xs font-semibold text-neutral-600">Selling price (NGN)<input name="price" type="number" min="0" step="0.01" required defaultValue={editing?.price ?? ""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold text-neutral-600">Compare-at price (optional)<input name="compare_at_price" type="number" min="0" step="0.01" defaultValue={editing?.compare_at_price ?? ""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold text-neutral-600">Stock quantity<input name="stock_quantity" type="number" min="0" step="1" defaultValue={editing?.stock_quantity ?? 0} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold text-neutral-600 sm:col-span-2">Short description<input name="short_description" maxLength={180} defaultValue={editing?.short_description || ""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold text-neutral-600 sm:col-span-2">Full description<textarea name="description" rows={4} defaultValue={editing?.description || ""} className="mt-2 w-full rounded-lg border border-neutral-200 p-3 text-sm font-normal outline-none focus:border-[#c9142d]"/></label>
            <label className="text-xs font-semibold text-neutral-600 sm:col-span-2">Product specifications (optional)
              <textarea name="specifications" rows={4} defaultValue={JSON.stringify(editing?.specifications || [], null, 2)} placeholder={'[{"label":"Material","value":"Aluminium"},{"label":"Connectivity","value":"Bluetooth 5.3"}]'} className="mt-2 w-full rounded-lg border border-neutral-200 p-3 font-mono text-xs font-normal outline-none focus:border-[#c9142d]"/>
              <span className="mt-1 block text-[10px] font-normal text-neutral-400">Add customer-facing details as a JSON array of label/value pairs. Leave blank if not applicable.</span>
            </label>
            <section className="sm:col-span-2 rounded-xl border border-neutral-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h3 className="text-sm font-semibold text-neutral-800">Product variants (optional)</h3><p className="mt-1 text-xs leading-5 text-neutral-500">Add choices such as colour, size, storage capacity or package. Each option can have its own SKU, price and stock.</p></div>
                <button type="button" onClick={() => setVariantDrafts((rows) => [...rows, { name: "", sku: "", optionsText: "", price: "", stockQuantity: "0", isActive: true }])} className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-semibold hover:border-[#c9142d]"><Plus size={14}/> Add option</button>
              </div>
              {variantDrafts.length === 0 ? <p className="mt-4 rounded-lg bg-neutral-50 px-3 py-4 text-xs text-neutral-500">No variants added. Products without options can be added directly to the bag.</p> : <div className="mt-4 space-y-3">
                {variantDrafts.map((variant, index) => <div key={variant.id || `new-${index}`} className="rounded-lg border border-neutral-200 p-3">
                  <div className="mb-3 flex items-center justify-between"><span className="text-xs font-bold text-neutral-700">Option {index + 1}</span><button type="button" onClick={() => setVariantDrafts((rows) => rows.filter((_, rowIndex) => rowIndex !== index))} className="text-xs font-semibold text-red-600">Remove</button></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-neutral-600">Option name<input value={variant.name} onChange={(event) => setVariantDrafts((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, name: event.target.value } : row))} placeholder="Black / Large" className="mt-1.5 h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
                    <label className="text-xs font-semibold text-neutral-600">Variant SKU (optional)<input value={variant.sku} onChange={(event) => setVariantDrafts((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, sku: event.target.value } : row))} placeholder="VEL-BLK-L" className="mt-1.5 h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
                    <label className="text-xs font-semibold text-neutral-600 sm:col-span-2">Option details as JSON<input value={variant.optionsText} onChange={(event) => setVariantDrafts((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, optionsText: event.target.value } : row))} placeholder='{"Color":"Black","Size":"Large"}' className="mt-1.5 h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal font-mono"/></label>
                    <label className="text-xs font-semibold text-neutral-600">Price override (optional)<input type="number" min="0" step="0.01" value={variant.price} onChange={(event) => setVariantDrafts((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, price: event.target.value } : row))} placeholder="Use product price" className="mt-1.5 h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
                    <label className="text-xs font-semibold text-neutral-600">Option stock quantity<input type="number" min="0" step="1" value={variant.stockQuantity} onChange={(event) => setVariantDrafts((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, stockQuantity: event.target.value } : row))} className="mt-1.5 h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
                    <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2"><input type="checkbox" checked={variant.isActive} onChange={(event) => setVariantDrafts((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, isActive: event.target.checked } : row))}/> Available for customers</label>
                  </div>
                </div>)}
              </div>}
              <p className="mt-3 text-[11px] leading-5 text-neutral-400">Example option details: {"{\"Color\":\"Black\",\"Size\":\"Large\"}"}. Removing a saved option makes it inactive; it is not deleted from the database.</p>
            </section>
            <section className="sm:col-span-2 rounded-xl border border-neutral-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><h3 className="text-sm font-semibold text-neutral-800">Product photo gallery <span className="text-[#c9142d]">*</span></h3><p className="mt-1 text-xs leading-5 text-neutral-500">Upload at least 5 product photos. These are separate from colour, size or other product variants.</p></div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${(editing?.product_images.length || 0) + imageFiles.length >= 5 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{(editing?.product_images.length || 0) + imageFiles.length}/5 minimum</span>
              </div>
              {editing?.product_images?.length ? <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {[...editing.product_images].sort((a,b)=>a.sort_order-b.sort_order).map((photo,index) => {
                  const url = supabase.storage.from(BUCKET).getPublicUrl(photo.storage_path).data.publicUrl;
                  return <div key={photo.id} className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100">
                    <Image src={url} alt={photo.alt_text || editing.name} fill sizes="120px" className="object-cover"/>
                    <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">{index + 1}</span>
                  </div>;
                })}
              </div> : <p className="mt-4 rounded-lg bg-neutral-50 px-3 py-4 text-xs text-neutral-500">No product photos uploaded yet.</p>}
              <label className="mt-4 block text-xs font-semibold text-neutral-600">Add product photos (select 5 or more at once; JPG, PNG, WebP or AVIF; max 5 MB each)
                <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" onChange={(event) => setImageFiles(Array.from(event.target.files || []))} className="mt-2 block w-full rounded-lg border border-dashed border-neutral-300 p-3 text-sm font-normal"/>
              </label>
              {imageFiles.length > 0 && <div className="mt-3 rounded-lg bg-neutral-50 p-3">
                <p className="text-xs font-semibold text-neutral-700">{imageFiles.length} new photo(s) selected</p>
                <ul className="mt-2 grid gap-1 text-[11px] text-neutral-500 sm:grid-cols-2">{imageFiles.map((file,index)=><li key={file.name + "-" + index} className="truncate">{index+1}. {file.name}</li>)}</ul>
                <button type="button" onClick={() => setImageFiles([])} className="mt-2 text-xs font-semibold text-[#c9142d]">Clear selected photos</button>
              </div>}
              <p className="mt-3 text-[11px] leading-5 text-neutral-400">All 5 photos will appear in the product detail gallery. Variant options are managed separately below.</p>
            </section>
            <div className="flex flex-wrap gap-5 sm:col-span-2">
              <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" name="track_inventory" defaultChecked={editing?.track_inventory ?? true}/> Track inventory</label>
              <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" name="is_featured" defaultChecked={editing?.is_featured ?? false}/> Featured product</label>
              <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" name="is_published" defaultChecked={editing?.is_published ?? false}/> Publish immediately</label>
            </div>
            <label className="text-xs font-semibold text-neutral-600">SEO title<input name="seo_title" maxLength={70} defaultValue={editing?.seo_title || ""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
            <label className="text-xs font-semibold text-neutral-600">SEO description<input name="seo_description" maxLength={160} defaultValue={editing?.seo_description || ""} className="mt-2 h-11 w-full rounded-lg border border-neutral-200 px-3 text-sm font-normal"/></label>
            <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4 sm:col-span-2"><button type="button" onClick={()=>setFormOpen(false)} className="rounded-lg border border-neutral-200 px-4 py-3 text-sm font-semibold">Cancel</button><button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><Upload size={15}/>{busy ? "Saving..." : editing ? "Save changes" : "Create product"}</button></div>
          </form>
        </section>
      </div>}
    </main>
  );
}
