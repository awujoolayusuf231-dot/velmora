import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Compass, Sparkles, Star } from "lucide-react";
import { getActiveCategories, getPublishedCatalogue } from "@/lib/catalogue";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Discover | Velmora",
  description: "Explore collections, editor picks and fresh finds at Velmora.",
};

const money = (amount: number) => new Intl.NumberFormat("en-NG", {
  style: "currency", currency: "NGN", maximumFractionDigits: 0,
}).format(amount);

export default async function DiscoverPage() {
  const [categories, products] = await Promise.all([
    getActiveCategories(),
    getPublishedCatalogue(),
  ]);

  const featured = products.filter((product) => product.isFeatured).slice(0, 4);
  const featuredIds = new Set(featured.map((product) => product.id));
  const fresh = products.filter((product) => !featuredIds.has(product.id) && product.id !== spotlight?.id).slice(0, 4);
  const spotlight = featured[0] || fresh[0] || products[0] || null;
  const otherFeatured = featured.filter((product) => product.id !== spotlight?.id);

  return (
    <main className="min-h-screen bg-[#fbfaf8] pb-24 text-[#19191b]">
      <header className="mx-auto flex h-[70px] max-w-7xl items-center justify-between border-b border-neutral-200 px-5 sm:h-[76px] sm:px-8">
        <Link href="/" className="text-[27px] font-extrabold tracking-[-.085em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <Link href="/explore/shop-all" className="inline-flex items-center gap-2 rounded-full border border-neutral-300 px-4 py-2.5 text-[11px] font-bold transition hover:border-[#c9142d] hover:text-[#c9142d]">Go to shop <ArrowUpRight size={14}/></Link>
      </header>

      <section className="mx-auto max-w-7xl px-5 pb-10 pt-9 sm:px-8 sm:pb-16 sm:pt-14">
        <div className="grid overflow-hidden rounded-[26px] bg-[#19191b] text-white lg:min-h-[430px] lg:grid-cols-[.9fr_1.1fr]">
          <div className="flex flex-col justify-center px-6 py-10 sm:px-12 sm:py-14">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.24em] text-white/55"><Compass size={14}/> The Velmora discovery journal</p>
            <h1 className="mt-5 max-w-xl text-[clamp(38px,8vw,68px)] font-semibold leading-[.98] tracking-[-.055em]">A fresh point<br/>of <span className="text-[#f1a0aa]">view.</span></h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-white/65">A considered look at collections, standout finds and the latest additions to our store.</p>
            <Link href="#discover-collections" className="mt-7 inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-bold text-[#19191b] transition hover:bg-[#f1a0aa]">Start exploring <ArrowRight size={15}/></Link>
          </div>
          <div className="relative min-h-[230px] bg-[#333] sm:min-h-[330px] lg:min-h-full">
            {spotlight?.image ? <Image src={spotlight.image} alt={spotlight.name} fill priority sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover opacity-90"/> : <div className="absolute inset-0 bg-gradient-to-br from-[#3b3032] via-[#6a343d] to-[#c9142d]"/>}
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/5 to-transparent"/>
            <div className="absolute bottom-5 left-5 right-5 sm:bottom-8 sm:left-8"><span className="rounded-full border border-white/35 bg-black/20 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.18em] backdrop-blur">Spotlight find</span>{spotlight && <p className="mt-3 max-w-lg text-xl font-semibold sm:text-2xl">{spotlight.name}</p>}</div>
          </div>
        </div>

        <section id="discover-collections" className="scroll-mt-8 pt-12 sm:pt-16">
          <div className="mb-6 flex items-end justify-between gap-4"><div><p className="text-[9px] font-extrabold uppercase tracking-[.22em] text-[#c9142d]">Explore your interests</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Collections to explore</h2><p className="mt-2 max-w-lg text-xs leading-6 text-neutral-500">Start with a category and find the things that fit your day.</p></div><Link href="/explore/collections" className="hidden items-center gap-1 text-xs font-bold text-neutral-600 hover:text-[#c9142d] sm:inline-flex">All collections <ArrowUpRight size={14}/></Link></div>
          {categories.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{categories.map((category, index) => <Link key={category.id} href={`/explore/collections/${category.slug}`} className={`group relative flex min-h-[150px] items-end overflow-hidden rounded-2xl bg-[#e9e6e2] p-4 sm:min-h-[205px] sm:p-5 ${index === 0 ? "sm:col-span-2" : ""}`}>{category.image_url && <Image src={category.image_url} alt="" fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition duration-500 group-hover:scale-105"/>}<span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"/><span className="relative z-10 max-w-[85%] text-sm font-semibold text-white sm:text-lg">{category.name}</span><span className="relative z-10 ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/90 text-[#19191b] transition group-hover:bg-[#c9142d] group-hover:text-white"><ArrowUpRight size={15}/></span></Link>)}</div> : <p className="rounded-2xl border border-dashed border-neutral-300 bg-white p-7 text-sm text-neutral-500">Collections will appear here as they are added.</p>}
          <Link href="/explore/collections" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-neutral-600 sm:hidden">Browse all collections <ArrowRight size={14}/></Link>
        </section>

        {otherFeatured.length > 0 && <section className="pt-14 sm:pt-20">
          <div className="mb-6 flex items-end justify-between gap-4"><div><p className="flex items-center gap-2 text-[9px] font-extrabold uppercase tracking-[.22em] text-[#c9142d]"><Sparkles size={13}/> Selected by Velmora</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">The edit</h2><p className="mt-2 text-xs text-neutral-500">A few products worth a closer look.</p></div><Link href="/explore/featured" className="inline-flex items-center gap-1 text-xs font-bold text-neutral-600 hover:text-[#c9142d]">See all <ArrowUpRight size={14}/></Link></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5">{otherFeatured.map((product) => <Link key={product.id} href={`/products/${product.slug}`} className="group min-w-0"><div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-neutral-100">{product.image && <Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition duration-500 group-hover:scale-[1.04]"/>}<span className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-1 text-[8px] font-bold uppercase tracking-wider text-[#c9142d]">Editor pick</span></div><p className="mt-3 text-[9px] font-bold uppercase tracking-wider text-neutral-400">{product.category}</p><h3 className="mt-1 line-clamp-2 text-xs font-semibold leading-5 group-hover:text-[#c9142d] sm:text-sm">{product.name}</h3><p className="mt-1 text-xs font-bold text-[#c9142d]">{money(product.price)}</p>{product.reviewCount ? <p className="mt-1 flex items-center gap-1 text-[10px] text-neutral-500"><Star size={11} className="fill-amber-400 text-amber-500"/>{product.averageRating?.toFixed(1)} · {product.reviewCount} {product.reviewCount === 1 ? "review" : "reviews"}</p> : null}</Link>)}</div>
        </section>}

        {fresh.length > 0 && <section className="mt-14 rounded-[24px] bg-[#f0eeeb] px-4 py-7 sm:mt-20 sm:px-8 sm:py-10">
          <div className="mb-6 flex items-end justify-between gap-4"><div><p className="text-[9px] font-extrabold uppercase tracking-[.22em] text-[#c9142d]">Just landed</p><h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">New to Velmora</h2><p className="mt-2 text-xs text-neutral-500">Recently added products, ready to explore.</p></div><Link href="/explore/shop-all" className="inline-flex items-center gap-1 text-xs font-bold text-neutral-700 hover:text-[#c9142d]">Shop all <ArrowUpRight size={14}/></Link></div>
          <div className="grid gap-3 sm:grid-cols-2">{fresh.map((product) => <Link key={product.id} href={`/products/${product.slug}`} className="group flex min-w-0 items-center gap-3 rounded-xl bg-white p-2.5 transition hover:shadow-md sm:gap-4 sm:p-3"><div className="relative h-[88px] w-[82px] shrink-0 overflow-hidden rounded-lg bg-neutral-100 sm:h-[112px] sm:w-[105px]">{product.image && <Image src={product.image} alt={product.name} fill sizes="110px" className="object-cover transition group-hover:scale-105"/>}</div><div className="min-w-0 flex-1"><p className="text-[9px] font-bold uppercase tracking-wider text-neutral-400">{product.category}</p><h3 className="mt-1 line-clamp-2 text-xs font-semibold leading-5 group-hover:text-[#c9142d] sm:text-sm">{product.name}</h3><p className="mt-2 text-xs font-bold text-[#c9142d]">{money(product.price)}</p></div><ArrowUpRight size={16} className="mr-1 shrink-0 text-neutral-400 group-hover:text-[#c9142d]"/></Link>)}</div>
        </section>}
      </section>
    </main>
  );
}
