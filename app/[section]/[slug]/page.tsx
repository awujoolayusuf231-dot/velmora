import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { InfoPage } from "@/components/info-page";
import { sitePages } from "@/lib/site-pages";
import { CatalogueGrid } from "@/components/catalogue-grid";
import { getActiveCategories, getPublishedCatalogue } from "@/lib/catalogue";

type PageProps = { params: Promise<{ section: string; slug: string }> };

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return sitePages.map(({ section, slug }) => ({ section, slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { section, slug } = await params;
  if (section === "explore") {
    if (slug === "shop-all") return { title: "Shop All", description: "Browse the live Velmora product catalogue." };
    if (slug === "collections") return { title: "Collections", description: "Browse Velmora products by collection." };
    if (slug === "featured") return { title: "Featured Products", description: "Explore products featured by Velmora." };
    if (slug === "digital-essentials") return { title: "Digital Essentials", description: "Explore Velmora's published digital products." };
  }
  const page = sitePages.find((item) => item.section === section && item.slug === slug);
  if (!page) return { title: "Page not found" };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: `/${page.section}/${page.slug}` },
    openGraph: { title: `${page.title} | Velmora`, description: page.description, type: "website" },
  };
}

export default async function InformationRoute({ params }: PageProps) {
  const { section, slug } = await params;

  if (section === "explore") {
    if (!["shop-all", "collections", "featured", "digital-essentials"].includes(slug)) notFound();
    const [products, categories] = await Promise.all([getPublishedCatalogue(), getActiveCategories()]);
    const pageTitle = slug === "shop-all" ? "Shop all" : slug === "collections" ? "Collections" : slug === "featured" ? "Featured products" : "Digital essentials";
    const pageDescription = slug === "shop-all"
      ? "Explore the products currently available across Velmora."
      : slug === "collections"
        ? "Browse our product collections. Choose a collection to see the products inside."
        : slug === "featured"
          ? "Discover products selected and highlighted by Velmora."
          : "Explore digital products available from Velmora.";
    const visibleProducts = slug === "featured" ? products.filter((product) => product.isFeatured)
      : slug === "digital-essentials" ? products.filter((product) => product.productType === "digital")
      : slug === "shop-all" ? products : [];

    return (
      <main className="min-h-screen bg-[#fcfbfa] px-4 pb-20 text-[#171719] sm:px-8">
        <header className={`mx-auto flex h-[76px] max-w-7xl items-center justify-between border-b border-neutral-200 ${slug === "shop-all" ? "shop-all-page-header" : ""}`}>
          <Link href="/" className="text-3xl font-bold tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 hover:text-[#c9142d]"><ArrowLeft size={15}/> Back to home</Link>
        </header>
        <div className="mx-auto max-w-7xl py-12 sm:py-16">
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#c9142d]">EXPLORE VELMORA</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{pageTitle}</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-neutral-600">{pageDescription}</p>
          {slug === "collections" ? (
            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => {
                const count = products.filter((product) => product.categoryId === category.id).length;
                return <Link key={category.id} href={`/explore/collections/${category.slug}`} className="group rounded-2xl border border-neutral-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-[#c9142d]">
                  <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#c9142d]">COLLECTION</p>
                  <h2 className="mt-3 text-xl font-semibold group-hover:text-[#c9142d]">{category.name}</h2>
                  <p className="mt-2 text-sm text-neutral-500">{category.description || "Explore products in this collection."}</p>
                  <div className="mt-5 flex items-center justify-between text-xs font-semibold text-neutral-600"><span>{count} {count === 1 ? "product" : "products"}</span><ArrowRight size={16}/></div>
                </Link>;
              })}
              {!categories.length && <p className="text-sm text-neutral-500">Collections are being prepared. Please check back soon.</p>}
            </div>
          ) : <CatalogueGrid products={visibleProducts} emptyTitle={slug === "featured" ? "No featured products yet" : slug === "digital-essentials" ? "No digital products yet" : "No products published yet"}/>}
        </div>
      </main>
    );
  }

  const page = sitePages.find((item) => item.section === section && item.slug === slug);
  if (!page) notFound();
  return <InfoPage page={page} />;
}
