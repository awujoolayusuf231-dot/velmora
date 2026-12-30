import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Compass, Sparkles } from "lucide-react";
import { CatalogueGrid } from "@/components/catalogue-grid";
import { getActiveCategories, getPublishedCatalogue } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Discover | Velmora",
  description: "Explore curated collections and handpicked finds from Velmora.",
};

export default async function DiscoverPage() {
  const [categories, products] = await Promise.all([getActiveCategories(), getPublishedCatalogue()]);
  const featured = products.filter((product) => product.isFeatured);
  const newArrivals = products.slice(0, 8);

  return (
    <main className="min-h-screen bg-[#fcfbfa] px-4 pb-20 text-[#171719] sm:px-8">
      <header className="mx-auto flex h-[76px] max-w-7xl items-center justify-between border-b border-neutral-200">
        <Link href="/" className="text-3xl font-bold tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <Link href="/explore/shop-all" className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 hover:text-[#c9142d]">Shop all <ArrowRight size={15}/></Link>
      </header>

      <section className="mx-auto max-w-7xl pt-10 sm:pt-16">
        <div className="relative overflow-hidden rounded-[28px] bg-[#171719] px-6 py-12 text-white sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-[#c9142d]/30 blur-3xl"/>
          <p className="relative flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.24em] text-white/65"><Compass size={14}/> The Velmora edit</p>
          <h1 className="relative mt-4 max-w-2xl text-4xl font-semibold tracking-tight sm:text-6xl">Find something<br/>worth discovering.</h1>
          <p className="relative mt-4 max-w-xl text-sm leading-7 text-white/70">Explore collections, browse featured picks and see what’s newly added to Velmora.</p>
          <Link href="/explore/shop-all" className="relative mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-neutral-900 transition hover:bg-neutral-200">Explore the shop <ArrowRight size={15}/></Link>
        </div>

        <section className="mt-12">
          <div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Browse by interest</p><h2 className="mt-2 text-2xl font-semibold tracking-tight">Explore collections</h2></div><Link href="/explore/shop-all" className="text-xs font-semibold text-neutral-600 hover:text-[#c9142d]">All products</Link></div>
          {categories.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{categories.map((category) => <Link key={category.id} href={`/explore/collections/${category.slug}`} className="group relative flex min-h-32 items-end overflow-hidden rounded-2xl border border-neutral-200 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md">{category.image_url ? <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center opacity-25 transition group-hover:opacity-35" style={{backgroundImage:`url("${category.image_url}")`}}/> : <div aria-hidden="true" className="absolute -right-5 -top-7 h-24 w-24 rounded-full bg-[#c9142d]/[.07]"/>}<span className="relative text-sm font-semibold">{category.name}</span><ArrowRight className="relative ml-auto text-neutral-400 transition group-hover:translate-x-1 group-hover:text-[#c9142d]" size={16}/></Link>)}</div> : <p className="rounded-xl border border-dashed border-neutral-300 p-6 text-sm text-neutral-500">Collections will appear here as they become available.</p>}
        </section>

        <section className="mt-14">
          <div className="mb-5"><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]"><Sparkles size={13}/> Handpicked for you</p><h2 className="mt-2 text-2xl font-semibold tracking-tight">Featured finds</h2><p className="mt-1 text-sm text-neutral-500">A closer look at products selected by Velmora.</p></div>
          <CatalogueGrid products={featured} emptyTitle="New featured finds are on the way" emptyDescription="Check back soon for products selected by the Velmora team."/>
        </section>

        <section className="mt-14">
          <div className="mb-5 flex items-end justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Fresh additions</p><h2 className="mt-2 text-2xl font-semibold tracking-tight">Recently added</h2></div><Link href="/explore/shop-all" className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 hover:text-[#c9142d]">View shop <ArrowRight size={14}/></Link></div>
          <CatalogueGrid products={newArrivals}/>
        </section>
      </section>
    </main>
  );
}
