"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, LoaderCircle, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AuthFormProps = { mode: "login" | "signup" };

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [message, setMessage] = useState(params.get("error") || "");
  const [busy, setBusy] = useState(false);
  const isSignup = mode === "signup";
  const requestedNext = params.get("next");
  const nextPath = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/account";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (error) throw error;
        if (data.session && data.user) {
          const { error: profileError } = await supabase.from("profiles").upsert({
            id: data.user.id,
            full_name: fullName.trim(),
          });
          if (profileError) throw profileError;
          router.push(nextPath);
          router.refresh();
        } else {
          setMessage("Account created. Check your email to confirm your address, then sign in.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) throw error;
        router.push("/account");
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#faf8f7] px-5 py-8 text-[#171719]">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-neutral-600 hover:text-[#c9142d]"><ArrowLeft size={16}/> Back to store</Link>
      </div>
      <div className="mx-auto grid min-h-[78vh] max-w-6xl items-center gap-12 py-12 md:grid-cols-[1fr_440px]">
        <section className="hidden md:block">
          <span className="text-xs font-bold uppercase tracking-[.24em] text-[#c9142d]">A better everyday starts here</span>
          <h1 className="mt-5 max-w-xl text-6xl font-semibold leading-[1.05] tracking-[-.055em]">Your space for <span className="text-[#c9142d]">good finds.</span></h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-neutral-600">Sign in to manage your account and keep your shopping experience in one place.</p>
          <div className="mt-10 flex items-center gap-3 text-sm text-neutral-600"><ShieldCheck className="text-[#c9142d]" size={20}/> Secure account access powered by Velmora.</div>
        </section>
        <section className="rounded-2xl border border-neutral-200 bg-white p-7 shadow-[0_24px_80px_rgba(20,20,20,.07)] sm:p-10">
          <span className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">{isSignup ? "Join Velmora" : "Welcome back"}</span>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">{isSignup ? "Create your account" : "Sign in to Velmora"}</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-500">{isSignup ? "Set up an account to keep your details and orders together." : "Enter your email and password to continue."}</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            {isSignup && <label className="block text-sm font-medium">Full name<input required autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none transition focus:border-[#c9142d] focus:ring-2 focus:ring-red-100" placeholder="Your full name"/></label>}
            <label className="block text-sm font-medium">Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none transition focus:border-[#c9142d] focus:ring-2 focus:ring-red-100" placeholder="you@example.com"/></label>
            <label className="block text-sm font-medium">Password<input required minLength={8} type="password" autoComplete={isSignup ? "new-password" : "current-password"} value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none transition focus:border-[#c9142d] focus:ring-2 focus:ring-red-100" placeholder="At least 8 characters"/></label>
            {message && <p role="status" className="rounded-lg bg-red-50 px-4 py-3 text-sm leading-6 text-[#a80e25]">{message}</p>}
            <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#c9142d] px-5 font-semibold text-white transition hover:bg-[#a80e25] disabled:cursor-not-allowed disabled:opacity-60">{busy ? <><LoaderCircle className="animate-spin" size={18}/> Please wait</> : <>{isSignup ? "Create account" : "Sign in"} <ArrowRight size={17}/></>}</button>
            {!isSignup && <div className="text-right"><Link href="/forgot-password" className="text-xs font-semibold text-[#c9142d] hover:underline">Forgot your password?</Link></div>}
          </form>
          <p className="mt-7 text-center text-sm text-neutral-500">{isSignup ? "Already have an account?" : "New to Velmora?"} <Link className="font-semibold text-[#c9142d] hover:underline" href={isSignup ? (nextPath === "/account" ? "/login" : `/login?next=${encodeURIComponent(nextPath)}`) : (nextPath === "/account" ? "/signup" : `/signup?next=${encodeURIComponent(nextPath)}`)}>{isSignup ? "Sign in" : "Create an account"}</Link></p>
          {!isSignup && <p className="mt-5 text-center text-xs text-neutral-400">Administrator access is granted separately and is not available through public registration.</p>}
        </section>
      </div>
    </main>
  );
}
