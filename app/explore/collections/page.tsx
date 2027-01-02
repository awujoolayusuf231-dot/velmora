import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { getActiveCategories } from "@/lib/catalogue";
import { absoluteUrl } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const description = "Explore Velmora collections across lifestyle, home, technology and everyday essentials. Find useful products selected for convenient shopping across Nigeria.";
  return {
    title: "Shop All Collections",
    description,
    alternates: { canonical: absoluteUrl("/explore/collections") },
    openGraph: { type: "website", title: "Shop All Collections | Velmora", description, url: absoluteUrl("/explore/collections") },
    twitter: { card: "summary", title: "Shop All Collections | Velmora", description },
  };
}

export default async function CollectionsPage() {
  const categories = await getActiveCategories();
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Velmora product collections",
    itemListElement: categories.map((category, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: category.name,
      url: absoluteUrl(`/explore/collections/${category.slug}`),
    })),
  };

  return (
    <main className="min-h-screen bg-[#fcfbfa] text-[#171719]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} />
      <header className="mx-auto flex h-[76px] max-w-7xl items-center justify-between border-b border-neutral-200 px-4 sm:px-8">
        <Link href="/" className="text-3xl font-bold tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 hover:text-[#c9142d]"><ArrowLeft size={15}/> Back to store</Link>
      </header>
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8 sm:py-16">
        <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#c9142d]">DISCOVER VELMORA</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Shop all collections</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-neutral-600">Explore thoughtfully selected products across our collections. Find useful everyday essentials, lifestyle pieces and more, all in one place.</p>
        {categories.length ? (
          <div className="mt-9 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <Link key={category.id} href={`/explore/collections/${category.slug}`} className="group overflow-hidden rounded-2xl border border-neutral-200 bg-white transition hover:-translate-y-1 hover:shadow-lg">
                <div className="relative aspect-[4/3] bg-neutral-100">
                  {category.image_url ? <Image src={category.image_url} alt={category.name} fill unoptimized sizes="(max-width:640px) 50vw,25vw" className="object-cover transition duration-500 group-hover:scale-105"/> : <div className="flex h-full items-center justify-center text-4xl font-semibold text-[#c9142d]/30">{category.name.slice(0,1)}</div>}
                </div>
                <div className="flex items-center justify-between gap-2 p-4">
                  <div><h2 className="text-sm font-semibold">{category.name}</h2><p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-500">{category.description || `Explore ${category.name.toLowerCase()} at Velmora.`}</p></div>
                  <ArrowUpRight size={17} className="shrink-0 text-[#c9142d]"/>
                </div>
              </Link>
            ))}
          </div>
        ) : <div className="mt-9 rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-sm text-neutral-500">New collections are being prepared. Please check back soon.</div>}
      </section>
      <footer className="bg-[#171719] px-5 py-8 pb-24 text-center text-xs text-neutral-400 sm:pb-8">© {new Date().getFullYear()} Velmora. Thoughtfully selected for everyday.</footer>
    </main>
  );
}
