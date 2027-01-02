import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductDetail } from "@/components/product-detail";
import { BagWidget } from "@/components/bag-widget";
import { VerifiedProductReviews } from "@/components/verified-product-reviews";
import { absoluteUrl } from "@/lib/seo";

const BUCKET = "velmora-product-images";
const FALLBACK = "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=1000&q=85";
type PageProps = { params: Promise<{ slug: string }> };

async function getProduct(slug: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("id,name,slug,sku,short_description,description,product_type,price,compare_at_price,currency,stock_quantity,track_inventory,is_featured,seo_title,seo_description,specifications,supplier_id,minimum_order_quantity,supplier_display_name,categories(name),product_images(id,storage_path,alt_text,sort_order),product_variants(id,name,sku,options,price,stock_quantity,is_active)")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (error) {
    console.error("Velmora product detail query failed:", error.message);
    throw new Error("Unable to load this product right now.");
  }
  if (!data) return null;

  const images = [...(data.product_images || [])].sort((a, b) => a.sort_order - b.sort_order).map((image) => ({
    id: image.id,
    url: supabase.storage.from(BUCKET).getPublicUrl(image.storage_path).data.publicUrl,
    alt: image.alt_text || data.name,
  }));

  return {
    id: data.id, name: data.name, slug: data.slug, sku: data.sku,
    category: data.categories?.[0]?.name || "Everyday essentials",
    shortDescription: data.short_description || "",
    description: data.description || data.short_description || "",
    productType: data.product_type, price: Number(data.price),
    compareAtPrice: data.compare_at_price == null ? null : Number(data.compare_at_price),
    currency: data.currency || "NGN", stockQuantity: data.stock_quantity,
    trackInventory: data.track_inventory, isFeatured: data.is_featured,
    supplierId: data.supplier_id,
    supplierName: data.supplier_display_name || null,
    minimumOrderQuantity: Number(data.minimum_order_quantity || 1),
    seoTitle: data.seo_title, seoDescription: data.seo_description,
    images: images.length ? images : [{ id: "fallback", url: FALLBACK, alt: data.name }],
    specifications: Array.isArray(data.specifications) ? data.specifications.filter((spec: unknown): spec is { label: string; value: string } => Boolean(spec && typeof spec === "object" && "label" in spec && "value" in spec && typeof (spec as {label:unknown}).label === "string" && typeof (spec as {value:unknown}).value === "string")) : [],
    variants: (data.product_variants || []).filter((variant) => variant.is_active).map((variant) => ({
      id: variant.id, name: variant.name, sku: variant.sku, options: variant.options,
      price: variant.price == null ? null : Number(variant.price),
      stockQuantity: variant.stock_quantity,
    })),
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: "Product not found" };
  const description = product.seoDescription || product.shortDescription || product.description.slice(0, 155);
  return {
    title: product.seoTitle || product.name,
    description,
    alternates: { canonical: absoluteUrl(`/products/${product.slug}`) },
    openGraph: {
      title: product.seoTitle || product.name,
      description,
      images: product.images[0] ? [{ url: product.images[0].url, alt: product.images[0].alt }] : [],
      type: "website",
      url: absoluteUrl(`/products/${product.slug}`),
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const supabase = await createClient();
  const { data: relatedRows, error: relatedError } = await supabase
    .from("products")
    .select("id,name,slug,price,product_images(storage_path,alt_text,sort_order)")
    .eq("is_published", true)
    .neq("id", product.id)
    .order("created_at", { ascending: false })
    .limit(4);

  if (relatedError) console.error("Velmora related products query failed:", relatedError.message);
  const { data: reviewRows, error: reviewError } = await supabase.from("product_reviews")
    .select("id,rating,review_text,created_at,reviewer_name")
    .eq("product_id", product.id).eq("status", "approved")
    .order("created_at", { ascending: false });
  if (reviewError) console.error("Velmora product reviews query failed:", reviewError.message);
  const relatedIds = (relatedRows || []).map((row) => row.id);
  const { data: relatedReviewRows } = relatedIds.length
    ? await supabase.from("product_reviews").select("product_id,rating").in("product_id", relatedIds).eq("status", "approved")
    : { data: [] };
  const relatedReviewSummary = new Map<string, { count: number; average: number }>();
  for (const review of relatedReviewRows || []) {
    const current = relatedReviewSummary.get(review.product_id) || { count: 0, average: 0 };
    current.average = (current.average * current.count + Number(review.rating)) / (current.count + 1);
    current.count += 1;
    relatedReviewSummary.set(review.product_id, current);
  }
  const averageRating = reviewRows?.length ? reviewRows.reduce((sum, review) => sum + Number(review.rating), 0) / reviewRows.length : 0;
  const related = (relatedRows || []).map((row) => {
    const first = [...(row.product_images || [])].sort((a, b) => a.sort_order - b.sort_order)[0];
    return {
      id: row.id, name: row.name, slug: row.slug, price: Number(row.price),
      image: first ? supabase.storage.from(BUCKET).getPublicUrl(first.storage_path).data.publicUrl : FALLBACK,
      reviewCount: relatedReviewSummary.get(row.id)?.count || 0,
      averageRating: relatedReviewSummary.get(row.id)?.average || 0,
    };
  });

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || product.description,
    sku: product.sku || undefined,
    image: product.images.map((image) => image.url),
    url: absoluteUrl(`/products/${product.slug}`),
    category: product.category,
    seller: { "@type": "Organization", name: "Velmora", url: absoluteUrl("/") },
    offers: {
      "@type": "Offer",
      url: absoluteUrl(`/products/${product.slug}`),
      priceCurrency: product.currency || "NGN",
      price: product.price,
      availability: product.trackInventory && product.stockQuantity <= 0
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
    },
    ...(reviewRows?.length ? {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: Number(averageRating.toFixed(2)),
        reviewCount: reviewRows.length,
        bestRating: 5,
        worstRating: 1,
      },
    } : {}),
  };

  return (
    <main className="min-h-screen bg-[#fcfbfa] text-[#171719]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c") }} />
      <div className="bg-[#c9142d] px-4 py-2 text-center text-[10px] tracking-wide text-white sm:text-xs">Shopping across Nigeria · Delivery fee is communicated separately before dispatch</div>
      <header className="sticky top-0 z-50 flex min-h-[68px] items-center justify-between gap-3 border-b border-neutral-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:h-[76px] sm:px-8 lg:px-10">
        <Link href="/" className="shrink-0 text-[26px] font-bold tracking-[-.08em] text-[#171719] sm:text-3xl">velmora<span className="text-[#c9142d]">.</span></Link>
        <nav className="hidden items-center gap-5 text-xs font-semibold text-neutral-600 md:flex"><Link href="/#shop" className="hover:text-[#c9142d]">Shop all</Link><Link href="/#collections" className="hover:text-[#c9142d]">Collections</Link><Link href="/#featured" className="hover:text-[#c9142d]">Featured</Link></nav>
        <div className="flex items-center gap-2"><BagWidget/><Link href="/#shop" className="hidden border border-neutral-200 px-4 py-2 text-xs font-semibold hover:border-[#c9142d] sm:inline-flex">Continue shopping</Link></div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
        <div className="mb-5 flex items-center gap-2 overflow-hidden text-[11px] text-neutral-500 sm:mb-7 sm:text-xs"><Link href="/" className="hover:text-[#c9142d]">Home</Link><span>/</span><Link href="/#shop" className="hover:text-[#c9142d]">Shop</Link><span>/</span><span className="truncate text-neutral-900">{product.name}</span></div>
        <ProductDetail product={product} />
        <div className="mt-5 flex items-center gap-1 text-xs text-neutral-500"><span className="text-amber-500">★</span>{reviewRows?.length ? <><strong className="text-neutral-800">{averageRating.toFixed(1)} / 5</strong><span>· {reviewRows.length} {reviewRows.length===1 ? "review" : "reviews"}</span></> : <span>0 reviews</span>}</div>
        <VerifiedProductReviews productId={product.id} reviews={(reviewRows || []).map((review) => ({ ...review, rating: Number(review.rating) }))} />
        {related.length > 0 && <section className="mt-14 border-t border-neutral-200 pt-10 sm:mt-20 sm:pt-12"><div className="mb-7 flex items-end justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">RELATED PRODUCTS</p><h2 className="mt-2 text-3xl font-semibold tracking-tight">You may also like</h2><p className="mt-2 max-w-lg text-sm leading-6 text-neutral-500">Explore more products from the Velmora collection.</p></div><Link href="/#shop" className="text-xs font-semibold text-[#c9142d]">Shop all</Link></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">{related.map((item) => <Link href={`/products/${item.slug}`} key={item.id} className="group min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white p-2 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-3"><div className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100"><Image src={item.image} alt={item.name} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition duration-500 group-hover:scale-105"/></div><h3 className="mt-3 text-sm font-semibold">{item.name}</h3><p className="mt-1 flex items-center gap-1 text-[11px] text-neutral-500"><span className="text-amber-500">★</span>{item.reviewCount ? <>{item.averageRating.toFixed(1)} · {item.reviewCount} {item.reviewCount===1 ? "review" : "reviews"}</> : "0 reviews"}</p><p className="mt-1 text-sm text-[#c9142d]">{new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(item.price)}</p></Link>)}</div></section>}
      </div>
      <footer className="mt-16 bg-[#171719] px-5 py-9 pb-24 text-center text-xs text-neutral-400 sm:pb-9">© {new Date().getFullYear()} Velmora. Thoughtfully selected for everyday.</footer>
    </main>
  );
}
