"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type PaymentState = "ready" | "pending" | "failed" | "busy";

export function PayOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [state, setState] = useState<PaymentState>("ready");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function verify(referenceToCheck = reference) {
    if (!referenceToCheck) {
      setMessage("We are locating your existing payment attempt. Please wait and do not make another payment.");
      return;
    }
    setBusy(true);
    setState("busy");
    setMessage("Checking the transaction directly with Paystack. Please do not pay again while we check.");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.functions.invoke("velmora-payments", {
        body: { action: "verify", reference: referenceToCheck },
      });
      if (error) throw new Error(error.message || "Paystack status could not be checked.");
      if (data?.error) throw new Error(String(data.error));
      if (data?.paid && data?.order_id) {
        setMessage("Payment confirmed. Refreshing your order…");
        router.refresh();
        return;
      }
      const status = String(data?.status || "pending").toLowerCase();
      if (status === "failed" || status === "abandoned") {
        setState("failed");
        setMessage("Paystack confirms that this payment did not complete. You can now safely start a new payment attempt.");
      } else {
        setState("pending");
        setMessage("Paystack has not confirmed a final result yet. Your order is protected. Do not start another payment. Check again shortly.");
      }
    } catch (err) {
      setState("pending");
      setMessage(err instanceof Error
        ? `${err.message} Your payment status is still unconfirmed. Do not pay again; check again shortly or contact Velmora support.`
        : "Payment status is unconfirmed. Do not pay again; check again shortly or contact Velmora support.");
    } finally {
      setBusy(false);
    }
  }

  async function startOrCheckPayment() {
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.functions.invoke("velmora-payments", {
        body: { action: "initialize", order_id: orderId },
      });
      if (error) throw new Error(error.message || "Payment status could not be checked.");
      if (data?.error) throw new Error(String(data.error));
      if (data?.payment_pending === true && typeof data.reference === "string") {
        setReference(data.reference);
        setState("pending");
        setMessage("A payment attempt already exists for this order. We have blocked another Paystack checkout to protect you from being charged twice.");
        return;
      }
      if (!data?.authorization_url || typeof data.authorization_url !== "string") {
        throw new Error("Paystack did not provide a secure checkout link. Your order has not been cancelled. Check its payment status before trying again.");
      }
      window.location.assign(data.authorization_url);
    } catch (err) {
      setState("pending");
      setMessage(err instanceof Error
        ? `${err.message} Do not make another payment until the status is confirmed.`
        : "Payment could not be started or confirmed. Do not pay again until the status is checked.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-7">
      {state === "pending" && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-2 text-amber-900"><AlertTriangle size={18} className="mt-0.5 shrink-0"/><div><p className="text-sm font-semibold">Payment status needs confirmation</p><p className="mt-1 text-xs leading-5">{message || "A payment attempt may already be active. Do not make another payment."}</p></div></div>
        </div>
      )}
      {state === "failed" && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-start gap-2 text-emerald-900"><CheckCircle2 size={18} className="mt-0.5 shrink-0"/><div><p className="text-sm font-semibold">Previous attempt confirmed unsuccessful</p><p className="mt-1 text-xs leading-5">{message}</p></div></div>
        </div>
      )}
      {state === "ready" && <p className="mb-3 flex items-center gap-2 text-xs leading-5 text-neutral-500"><ShieldCheck size={16} className="shrink-0 text-emerald-700"/> Velmora checks for an existing payment before opening Paystack. If a payment is still processing, another checkout is blocked.</p>}
      <button type="button" onClick={() => state === "pending" && reference ? void verify() : void startOrCheckPayment()} disabled={busy}
        className={`flex min-h-12 w-full items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${state === "pending" ? "bg-neutral-800 hover:bg-neutral-900" : "bg-[#c9142d] hover:bg-[#a80e25]"}`}>
        {busy ? <><LoaderCircle className="animate-spin" size={17}/> Checking Paystack…</>
          : state === "pending" ? "Check payment status — do not pay again"
          : state === "failed" ? <><LockKeyhole size={16}/> Try payment again safely</>
          : <><LockKeyhole size={16}/> Pay securely with Paystack</>}
      </button>
      {state === "failed" && <p className="mt-2 text-center text-[11px] text-neutral-500">A new attempt is allowed because Paystack confirmed the previous attempt failed.</p>}
    </div>
  );
}
