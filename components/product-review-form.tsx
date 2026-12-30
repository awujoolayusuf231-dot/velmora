"use client";

import { useState, type FormEvent } from "react";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ProductReviewForm({ productId, orderId, orderItemId, userId }: {
  productId: string; orderId: string; orderItemId: string; userId: string;
}) {
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (review.trim().length < 10) {
      setError("Please write at least 10 characters about your experience.");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { error: insertError } = await supabase.from("product_reviews").insert({
      product_id: productId,
      order_id: orderId,
      order_item_id: orderItemId,
      user_id: userId,
      rating,
      review_text: review.trim(),
      status: "pending",
    });
    setBusy(false);
    if (insertError) {
      setError(insertError.code === "23505"
        ? "A review has already been submitted for this item."
        : "We could not submit your review. Please try again.");
      return;
    }
    setSent(true);
  }

  if (sent) return <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">Thank you. Your verified-purchase review has been submitted and will appear after moderation.</p>;

  return (
    <form onSubmit={submit} className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
      <p className="text-xs font-semibold">How was this product?</p>
      <div className="mt-2 flex items-center gap-1" role="group" aria-label="Choose a rating">
        {[1,2,3,4,5].map((value) => <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} star${value === 1 ? "" : "s"}`} className="p-1"><Star size={20} className={value <= rating ? "fill-[#c9142d] text-[#c9142d]" : "text-neutral-300"}/></button>)}
      </div>
      <label className="mt-3 block text-xs font-semibold">Your review
        <textarea value={review} onChange={(event) => setReview(event.target.value)} minLength={10} maxLength={2000} required rows={3} placeholder="Share your experience with this product…" className="mt-2 w-full resize-y border border-neutral-200 bg-white p-3 text-sm outline-none focus:border-[#c9142d]"/>
      </label>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
      <button disabled={busy} className="mt-3 bg-[#c9142d] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Submitting…" : "Submit review"}</button>
    </form>
  );
}
