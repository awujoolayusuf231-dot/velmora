"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function WishlistButton({ productId }: { productId: string }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) { if (active) setBusy(false); return; }
      const { data: row } = await supabase.from("customer_wishlists")
        .select("product_id").eq("user_id", data.user.id).eq("product_id", productId).maybeSingle();
      if (active) { setSaved(Boolean(row)); setBusy(false); }
    }).catch(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [productId]);

  async function toggle() {
    setMessage("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = "/login?next=" + encodeURIComponent(window.location.pathname); return; }
    setBusy(true);
    const result = saved
      ? await supabase.from("customer_wishlists").delete().eq("user_id", user.id).eq("product_id", productId)
      : await supabase.from("customer_wishlists").insert({ user_id: user.id, product_id: productId });
    setBusy(false);
    if (result.error) { setMessage("Could not update your wishlist. Please try again."); return; }
    setSaved(!saved);
    setMessage(saved ? "Removed from your wishlist." : "Saved to your wishlist.");
  }

  return <div className="flex flex-wrap items-center gap-3">
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={saved}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-neutral-200 px-4 text-sm font-semibold text-neutral-700 transition hover:border-[#c9142d] hover:text-[#c9142d] disabled:opacity-50">
      <Heart size={17} fill={saved ? "currentColor" : "none"} className={saved ? "text-[#c9142d]" : ""}/>
      {saved ? "Saved" : "Save to wishlist"}
    </button>
    {message && <span role="status" className="text-xs text-neutral-500">{message}</span>}
    {saved && <Link href="/account/wishlist" className="text-xs font-semibold text-[#c9142d]">View wishlist</Link>}
  </div>;
}
