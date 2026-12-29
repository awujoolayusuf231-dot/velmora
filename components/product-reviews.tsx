"use client";

import { Star } from "lucide-react";

type Review = { id: string; rating: number; review_text: string; created_at: string };
export function ProductReviews({ reviews }: { reviews: Review[] }) {
  if (!reviews.length) return <section className="mt-16 border-t border-neutral-200 pt-10"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Customer feedback</p><h2 className="mt-2 text-2xl font-semibold">Reviews</h2><p className="mt-3 text-sm text-neutral-500">No published reviews yet. Verified customer feedback will appear here.</p></section>;
  const average = reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length;
  return <section className="mt-16 border-t border-neutral-200 pt-10">
    <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c9142d]">Customer feedback</p>
    <div className="mt-2 flex flex-wrap items-end gap-3"><h2 className="text-2xl font-semibold">Reviews</h2><span className="text-sm font-semibold">{average.toFixed(1)} / 5</span><span className="text-xs text-neutral-500">({reviews.length} published)</span></div>
    <div className="mt-6 grid gap-4 sm:grid-cols-2">{reviews.map((item) => <article key={item.id} className="border border-neutral-200 bg-white p-5"><div className="flex items-center gap-1" aria-label={`${item.rating} out of 5 stars`}>{[1,2,3,4,5].map((star)=><Star key={star} size={14} className={star <= item.rating ? "fill-[#c9142d] text-[#c9142d]" : "text-neutral-200"}/>)}</div><p className="mt-3 whitespace-pre-line text-sm leading-6 text-neutral-700">{item.review_text}</p><p className="mt-4 text-[10px] text-neutral-400">Verified purchase · {new Date(item.created_at).toLocaleDateString("en-NG",{dateStyle:"medium"})}</p></article>)}</div>
  </section>;
}
