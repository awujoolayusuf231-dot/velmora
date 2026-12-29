"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, LockKeyhole } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function SetNewPasswordForm() {
  const router=useRouter();
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if(password.length<8) { setError("Use at least 8 characters for your new password."); return; }
    if(password!==confirm) { setError("The passwords do not match."); return; }
    setBusy(true);
    try {
      const supabase=createClient();
      const {data:{user},error:sessionError}=await supabase.auth.getUser();
      if(sessionError || !user) throw new Error("Your reset link is invalid or has expired. Request a new reset link.");
      const {error:updateError}=await supabase.auth.updateUser({password});
      if(updateError) throw updateError;
      setMessage("Your password has been updated. Redirecting to your account…");
      window.setTimeout(()=>{router.replace("/account");router.refresh();},900);
    } catch(err) {
      setError(err instanceof Error ? err.message : "We could not update your password. Please try again.");
    } finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-[#faf8f7] px-5 py-8 text-[#171719]"><div className="mx-auto max-w-6xl"><Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><section className="mx-auto mt-20 max-w-md rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm"><LockKeyhole className="text-[#c9142d]" size={30}/><h1 className="mt-5 text-2xl font-semibold">Choose a new password</h1><p className="mt-2 text-sm leading-6 text-neutral-500">Create a new password for your Velmora account.</p><form onSubmit={submit} className="mt-7 space-y-4"><label className="block text-xs font-semibold">New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label><label className="block text-xs font-semibold">Confirm new password<input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3 text-sm outline-none focus:border-[#c9142d]"/></label>{error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}{message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}<button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#c9142d] px-5 text-sm font-semibold text-white disabled:opacity-60">{busy ? <><LoaderCircle className="animate-spin" size={17}/> Updating…</> : "Update password"}</button></form><Link href="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-neutral-600"><ArrowLeft size={15}/> Back to sign in</Link></section></div></main>;
}
