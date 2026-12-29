"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function PasswordRecoveryForm() {
  const [email,setEmail]=useState("");
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const supabase=createClient();
      const {error:resetError}=await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/account/reset-password")}`,
      });
      if(resetError) throw resetError;
      setMessage("If an account exists for that email, a password reset link will be sent. Check your inbox.");
    } catch(err) {
      setError(err instanceof Error ? err.message : "We could not send the reset link. Please try again.");
    } finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#faf8f7] px-5 py-8 text-[#171719]"><div className="mx-auto max-w-6xl"><Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><section className="mx-auto mt-20 max-w-md rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm"><Mail className="text-[#c9142d]" size={30}/><h1 className="mt-5 text-2xl font-semibold">Reset your password</h1><p className="mt-2 text-sm leading-6 text-neutral-500">Enter the email address linked to your Velmora account. We’ll send you a secure reset link.</p><form onSubmit={submit} className="mt-7 space-y-4"><label className="block text-xs font-semibold">Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label>{error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}{message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm leading-6 text-emerald-800">{message}</p>}<button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#c9142d] px-5 text-sm font-semibold text-white disabled:opacity-60">{busy ? <><LoaderCircle className="animate-spin" size={17}/> Sending…</> : "Send reset link"}</button></form><Link href="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-neutral-600"><ArrowLeft size={15}/> Back to sign in</Link></section></div></main>;
}
