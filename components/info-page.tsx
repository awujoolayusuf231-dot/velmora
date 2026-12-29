"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";
import type { SitePage } from "@/lib/site-pages";

export function InfoPage({ page }: { page: SitePage }) {
  return (
    <main className="min-h-screen bg-[#fcfbfa] text-[#171719]">
      <div className="bg-[#c9142d] px-4 py-2 text-center text-[10px] tracking-wide text-white sm:text-xs">
        Shopping across Nigeria · Delivery fees are communicated separately before dispatch
      </div>
      <header className="sticky top-0 z-40 flex h-[72px] items-center justify-between border-b border-neutral-200 bg-white/95 px-5 backdrop-blur sm:px-10">
        <Link href="/" className="text-3xl font-bold tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <Link href="/#shop" className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 hover:text-[#c9142d]">
          <ArrowLeft size={15}/> Back to shop
        </Link>
      </header>

      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-20">
        <article className="min-w-0">
          <div className="mb-8 flex items-center gap-2 text-[11px] text-neutral-500">
            <Link href="/" className="hover:text-[#c9142d]">Home</Link><span>/</span>
            <span className="capitalize">{page.section.replace("-", " ")}</span><span>/</span>
            <span className="text-neutral-900">{page.title}</span>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#c9142d]">{page.eyebrow}</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-[-.045em] sm:text-5xl">{page.title}</h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-neutral-600 sm:text-lg">{page.description}</p>
          <div className="mt-10 space-y-8">
            {page.sections.map((section) => (
              <section key={section.heading} className="border-t border-neutral-200 pt-7">
                <h2 className="text-xl font-semibold tracking-tight">{section.heading}</h2>
                {section.body.map((paragraph) => <p key={paragraph} className="mt-3 max-w-3xl text-sm leading-7 text-neutral-600">{paragraph}</p>)}
                {section.bullets && <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-7 text-neutral-600">{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>}
              </section>
            ))}
          </div>
          <Link href={page.actionHref} className="mt-10 inline-flex min-h-12 items-center gap-3 bg-[#c9142d] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a80e25]">
            {page.actionLabel}<ArrowUpRight size={17}/>
          </Link>
        </article>

        <aside className="h-fit rounded-2xl border border-neutral-200 bg-white p-6 lg:sticky lg:top-28">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.15em] text-[#c9142d]"><ShieldCheck size={16}/> Velmora guide</div>
          <h2 className="mt-3 text-lg font-semibold">Explore more</h2>
          <nav className="mt-4 space-y-1">
            {page.related.map((item) => <Link key={item.href} href={item.href} className="flex items-center justify-between gap-3 border-b border-neutral-100 py-3 text-sm text-neutral-600 transition hover:text-[#c9142d]"><span>{item.label}</span><ArrowRight size={15}/></Link>)}
          </nav>
          <div className="mt-6 rounded-xl bg-[#fff4f3] p-4">
            <p className="text-xs leading-6 text-neutral-700">Need help with an order? Open your customer account to review order details.</p>
            <Link href="/account/orders" className="mt-3 inline-flex text-xs font-bold text-[#c9142d]">View your orders <ArrowUpRight size={14}/></Link>
          </div>
        </aside>
      </div>

      <footer className="bg-[#171719] px-5 py-8 text-center text-xs text-neutral-400">
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-3">
          <Link href="/explore/shop-all" className="hover:text-white">Explore</Link>
          <Link href="/customer-care/faqs" className="hover:text-white">Customer care</Link>
          <Link href="/about/our-story" className="hover:text-white">About Velmora</Link>
          <Link href="/about/privacy-policy" className="hover:text-white">Privacy</Link>
          <Link href="/about/terms-conditions" className="hover:text-white">Terms</Link>
        </div>
        <p className="mt-5">© {new Date().getFullYear()} Velmora. Thoughtfully selected for everyday.</p>
      </footer>
    </main>
  );
}
