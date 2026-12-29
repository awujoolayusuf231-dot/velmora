"use client";

import { useState } from "react";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function PayOrderButton({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function startPayment() {
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      const { data, error: invokeError } = await supabase.functions.invoke("velmora-payments", {
        body: { action: "initialize", order_id: orderId },
      });
      if (invokeError) throw new Error("Payment could not be started. Please try again or contact Velmora support.");
      if (data?.error) throw new Error(String(data.error));
      if (!data?.authorization_url || typeof data.authorization_url !== "string") {
        throw new Error("Paystack did not return a secure checkout link.");
      }
      window.location.assign(data.authorization_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment could not be started.");
      setBusy(false);
    }
  }

  return (
    <div className="mt-7">
      <button type="button" onClick={() => void startPayment()} disabled={busy}
        className="flex h-12 w-full items-center justify-center gap-2 bg-[#c9142d] px-5 text-sm font-semibold text-white transition hover:bg-[#a80e25] disabled:opacity-60">
        {busy ? <><LoaderCircle className="animate-spin" size={17}/> Connecting to Paystack…</> : <><LockKeyhole size={16}/> Pay securely with Paystack</>}
      </button>
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs leading-5 text-red-700">{error}</p>}
    </div>
  );
}
