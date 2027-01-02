import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CatalogueGrid } from "@/components/catalogue-grid";
import { getActiveCategories, getPublishedCatalogue } from "@/lib/catalogue";
import { absoluteUrl } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const categories = await getActiveCategories();
  const category = categories.find((item) => item.slug === slug);
  if (!category) return { title: "Collection not found", robots: { index: false, follow: false } };
  const description = category.description || `Shop ${category.name} products at Velmora. Discover selected ${category.name.toLowerCase()} products with convenient online shopping across Nigeria.`;
  return {
    title: `${category.name} Collection`,
    description,
    alternates: { canonical: absoluteUrl(`/explore/collections/${category.slug}`) },
    openGraph: { type: "website", title: `${category.name} Collection | Velmora`, description, url: absoluteUrl(`/explore/collections/${category.slug}`) },
    twitter: { card: "summary", title: `${category.name} Collection | Velmora`, description },
  };
}

export default async function CollectionDetailPage({ params }: Props) {
  const { slug } = await params;
  const [categories, products] = await Promise.all([getActiveCategories(), getPublishedCatalogue()]);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();
  const items = products.filter((product) => product.categoryId === category.id);
  return (
    <main className="min-h-screen bg-[#fcfbfa] px-4 pb-20 text-[#171719] sm:px-8">
      <header className="mx-auto flex h-[76px] max-w-7xl items-center justify-between border-b border-neutral-200">
        <Link href="/" className="text-3xl font-bold tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <Link href="/explore/collections" className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 hover:text-[#c9142d]"><ArrowLeft size={15}/> All collections</Link>
      </header>
      <div className="mx-auto max-w-7xl py-12 sm:py-16">
        <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#c9142d]">VELMORA COLLECTION</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">{category.name}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-neutral-600">{category.description || `Explore products in the ${category.name} collection.`}</p>
        <p className="mt-5 text-xs font-semibold text-neutral-500">{items.length} {items.length === 1 ? "product" : "products"}</p>
        <CatalogueGrid products={items}/>
      </div>
    </main>
  );
}
