"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function PaymentCallback({ reference }: { reference: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [message, setMessage] = useState("Confirming your payment securely with Paystack…");
  const [failed, setFailed] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const verifyPayment = useCallback(async () => {
    if (!reference || verifying) return;
    setVerifying(true);
    setFailed(false);
    setMessage("Confirming your payment securely with Paystack…");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.functions.invoke("velmora-payments", {
        body: { action: "verify", reference },
      });
      if (error) throw new Error(error.message || "Payment verification could not be completed.");
      if (data?.error) throw new Error(String(data.error));
      if (data?.paid && data?.order_id) {
        setMessage("Payment confirmed. Taking you to your order…");
        router.replace(`/order-confirmation/${data.order_id}?payment=success`);
        router.refresh();
        return;
      }
      setMessage(data?.status
        ? `Paystack reports this payment as ${String(data.status)}. Your order has not been marked paid.`
        : "Payment is not confirmed yet. Please check your order status before retrying.");
      setFailed(true);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Payment verification could not be completed.");
      setFailed(true);
    } finally {
      setVerifying(false);
    }
  }, [reference, router, verifying]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!reference) {
      setMessage("We could not find a Paystack transaction reference. Check your order before trying again.");
      setFailed(true);
      return;
    }
    void verifyPayment();
  }, [reference, verifyPayment]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf8f7] px-5 py-10 text-[#171719]">
      <section className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-8 text-center sm:p-10">
        <Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        {verifying ? <LoaderCircle className="mx-auto mt-9 animate-spin text-[#c9142d]" size={42}/> : failed ? <CircleAlert className="mx-auto mt-9 text-amber-600" size={42}/> : <CheckCircle2 className="mx-auto mt-9 text-emerald-600" size={42}/>}
        <h1 className="mt-5 text-2xl font-semibold">Payment verification</h1>
        <p role="status" aria-live="polite" className="mt-3 text-sm leading-6 text-neutral-600">{message}</p>
        {failed && (
          <div className="mt-7 flex flex-col gap-3">
            <button type="button" onClick={() => void verifyPayment()} disabled={verifying} className="bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
              {verifying ? "Verifying payment…" : "Retry payment verification"}
            </button>
            <Link href="/account/orders" className="text-sm font-semibold text-neutral-600">Open Order Management</Link>\n            <Link href="/account" className="text-sm font-semibold text-neutral-600">View my account</Link>
            <Link href="/" className="text-sm font-semibold text-neutral-600">Return to store</Link>
          </div>
        )}
        <p className="mt-6 text-[11px] leading-5 text-neutral-400">Important: do not pay again or reopen checkout while this transaction is pending. Check Order Management or contact Velmora support if the status remains unclear.</p>
      </section>
    </main>
  );
}
