"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, PackageSearch, Search, SlidersHorizontal, Star } from "lucide-react";

export type CatalogueProduct = {
  id: string; name: string; slug: string; category: string; price: number;
  compareAtPrice: number | null; description: string; image: string | null;
  isFeatured?: boolean; productType?: "physical" | "digital";
  reviewCount?: number; averageRating?: number;
  stockQuantity?: number; trackInventory?: boolean;
};
const money = (amount: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);

export function CatalogueGrid({ products, emptyTitle = "No products here yet", emptyDescription = "Please check back soon as Velmora adds more products." }: {
  products: CatalogueProduct[]; emptyTitle?: string; emptyDescription?: string;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("featured");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [rating, setRating] = useState("0");
  const [availability, setAvailability] = useState("all");
  const [productType, setProductType] = useState("all");
  const invalidPriceRange = Boolean(minPrice && maxPrice && Number(minPrice) > Number(maxPrice));\n  const categories = useMemo(() => ["All", ...Array.from(new Set(products.map((product) => product.category))).sort()], [products]);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const result = products.filter((product) =>
      (category === "All" || product.category === category) &&
      (!term || `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(term)) &&
      !invalidPriceRange &&\n      (!minPrice || product.price >= Number(minPrice)) &&
      (!maxPrice || product.price <= Number(maxPrice)) &&
      (Number(rating) === 0 || (product.reviewCount || 0) > 0 && (product.averageRating || 0) >= Number(rating)) &&
      (availability === "all" || (availability === "in-stock" ? !(product.trackInventory && (product.stockQuantity || 0) <= 0) : Boolean(product.trackInventory && (product.stockQuantity || 0) <= 0))) &&
      (productType === "all" || (product.productType || "physical") === productType)
    );
    return result.sort((a,b) => {
      if (sort === "price-low") return a.price - b.price;
      if (sort === "price-high") return b.price - a.price;
      if (sort === "name") return a.name.localeCompare(b.name);\n      if (sort === "rating") return (b.averageRating || 0) - (a.averageRating || 0);
      if (sort === "featured") return Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
      return 0;
    });
  }, [products, query, category, sort, minPrice, maxPrice, rating, availability, productType]);

  const hasFilters = Boolean(query || category !== "All" || minPrice || maxPrice || rating !== "0" || availability !== "all" || productType !== "all");
  const clearFilters = () => { setQuery(""); setCategory("All"); setMinPrice(""); setMaxPrice(""); setRating("0"); setAvailability("all"); setProductType("all"); };

  return <section className="mt-8">
    <div className="grid gap-3 rounded-2xl border border-neutral-200 bg-white p-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:p-4">
      <label className="flex h-11 items-center gap-3 border border-neutral-200 px-3 text-neutral-400 focus-within:border-[#c9142d]"><Search size={17}/><input value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search products and collections" aria-label="Search products" className="w-full min-w-0 bg-transparent text-sm text-neutral-800 outline-none placeholder:text-neutral-400"/></label>
      <label className="flex h-11 items-center gap-2 border border-neutral-200 px-3 text-neutral-500"><SlidersHorizontal size={16}/><select value={sort} onChange={(event)=>setSort(event.target.value)} aria-label="Sort products" className="w-full bg-transparent text-xs font-semibold text-neutral-700 outline-none"><option value="featured">Featured first</option><option value="newest">Default order</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name: A to Z</option><option value="rating">Top rated</option></select></label>
      <div className="flex gap-2 overflow-x-auto pb-1 sm:col-span-2">{categories.map((item)=><button key={item} type="button" onClick={()=>setCategory(item)} className={`shrink-0 rounded-full border px-3.5 py-2 text-[11px] font-semibold transition ${category===item ? "border-[#c9142d] bg-[#c9142d] text-white" : "border-neutral-200 text-neutral-600 hover:border-[#c9142d] hover:text-[#c9142d]"}`}>{item}</button>)}</div>
      <div className="grid gap-3 border-t border-neutral-100 pt-3 sm:col-span-2 sm:grid-cols-2 lg:grid-cols-4">
        <div><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-neutral-500">Price range (₦)</p><div className="flex gap-2"><input aria-label="Minimum price" inputMode="numeric" type="number" min="0" placeholder="Min" value={minPrice} onChange={(event)=>setMinPrice(event.target.value)} className="w-1/2 min-w-0 rounded border border-neutral-200 px-2 py-2 text-xs outline-none focus:border-[#c9142d]"/><input aria-label="Maximum price" inputMode="numeric" type="number" min="0" placeholder="Max" value={maxPrice} onChange={(event)=>setMaxPrice(event.target.value)} className="w-1/2 min-w-0 rounded border border-neutral-200 px-2 py-2 text-xs outline-none focus:border-[#c9142d]"/></div></div>
        <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Customer rating<select value={rating} onChange={(event)=>setRating(event.target.value)} className="mt-2 block h-9 w-full rounded border border-neutral-200 bg-white px-2 text-xs font-medium normal-case text-neutral-700"><option value="0">All ratings</option><option value="4">4 stars & above</option><option value="3">3 stars & above</option><option value="2">2 stars & above</option></select></label>
        <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Availability<select value={availability} onChange={(event)=>setAvailability(event.target.value)} className="mt-2 block h-9 w-full rounded border border-neutral-200 bg-white px-2 text-xs font-medium normal-case text-neutral-700"><option value="all">All availability</option><option value="in-stock">Available</option><option value="out-of-stock">Out of stock</option></select></label>
        <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Product type<select value={productType} onChange={(event)=>setProductType(event.target.value)} className="mt-2 block h-9 w-full rounded border border-neutral-200 bg-white px-2 text-xs font-medium normal-case text-neutral-700"><option value="all">All product types</option><option value="physical">Physical products</option><option value="digital">Digital products</option></select></label>
      </div>
    </div>
    {invalidPriceRange && <p role="alert" className="mt-3 text-xs font-medium text-red-600">Minimum price must be less than or equal to maximum price.</p>}\n    <div className="mt-5 flex items-center justify-between"><p className="text-xs text-neutral-500">{filtered.length} {filtered.length===1 ? "product" : "products"} found</p>{hasFilters && <button type="button" onClick={clearFilters} className="text-xs font-semibold text-[#c9142d]">Clear all filters</button>}</div>
    {!filtered.length ? <div className="mt-5 rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center"><PackageSearch className="mx-auto text-neutral-300" size={34}/><h2 className="mt-4 text-lg font-semibold">{query || category!=="All" ? "No matching products" : emptyTitle}</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-neutral-500">{query || category!=="All" ? "Try another search or clear your filters." : emptyDescription}</p><button type="button" onClick={clearFilters} className="mt-5 text-sm font-semibold text-[#c9142d]">Show all products</button><Link href="/explore/shop-all" className="mt-5 ml-5 inline-flex items-center gap-2 text-sm font-semibold text-[#c9142d]">Browse all products <ArrowRight size={16}/></Link></div> :
    <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">{filtered.map((product)=><article key={product.id} className="group min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white p-2 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-3"><Link href={`/products/${product.slug}`} className="block"><div className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100">{product.image ? <Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" className="object-cover transition duration-500 group-hover:scale-105"/> : <div className="grid h-full place-items-center text-sm text-neutral-400">Image coming soon</div>}{product.isFeatured && <span className="absolute left-3 top-3 bg-[#c9142d] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">Featured</span>}{product.productType==="digital" && <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-neutral-800">Digital</span>}{product.trackInventory && product.stockQuantity !== undefined && product.stockQuantity <= 0 && <span className="absolute bottom-2 right-2 rounded-full bg-neutral-900/90 px-2.5 py-1 text-[10px] font-semibold text-white">Out of stock</span>}</div><p className="mt-3 text-[9px] font-semibold uppercase tracking-[.12em] text-neutral-500">{product.category}</p><h2 className="mt-1 line-clamp-2 text-sm font-semibold leading-6 text-neutral-900 group-hover:text-[#c9142d]">{product.name}</h2><div className="mt-1.5 flex items-center gap-1 text-[11px] text-neutral-500"><Star size={12} className="fill-amber-400 text-amber-500"/>{product.reviewCount ? <><span className="font-semibold text-neutral-700">{product.averageRating?.toFixed(1)}</span><span>({product.reviewCount} {product.reviewCount===1 ? "review" : "reviews"})</span></> : <span>0 reviews</span>}</div>{product.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-500">{product.description}</p>}<div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-sm font-bold text-[#c9142d]">{money(product.price)}</span>{product.compareAtPrice!==null && product.compareAtPrice>product.price && <><span className="text-[10px] text-neutral-400 line-through">{money(product.compareAtPrice)}</span><span className="text-[9px] font-bold text-emerald-700">-{Math.round((1-product.price/product.compareAtPrice)*100)}%</span></>}</div></Link></article>)}</div>}
  </section>;
}
