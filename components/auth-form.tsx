"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, LoaderCircle, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AuthFormProps = { mode: "login" | "signup" };
type AccountType = "customer" | "supplier" | "vendor";

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [fullName,setFullName]=useState("");
  const [accountType,setAccountType]=useState<AccountType>(
    params.get("type")==="supplier"?"supplier":params.get("type")==="vendor"?"vendor":"customer"
  );
  const [businessName,setBusinessName]=useState("");
  const [phone,setPhone]=useState("");
  const [whatsapp,setWhatsapp]=useState("");
  const [address,setAddress]=useState("");
  const [message,setMessage]=useState(params.get("error")||"");
  const [busy,setBusy]=useState(false);
  const isSignup=mode==="signup";
  const requestedNext=params.get("next");
  const safeNext=requestedNext?.startsWith("/")&&!requestedNext.startsWith("//")?requestedNext:null;
  const nextPath=isSignup?(accountType==="supplier"?"/supplier":accountType==="vendor"?"/vendor":"/account"):(safeNext||"/account");
  const isPartner=accountType!=="customer";

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setMessage("");
    try {
      const supabase=createClient();
      if(isSignup) {
        if(isPartner&&!businessName.trim()) throw new Error("Enter your business name to continue.");
        const {data,error}=await supabase.auth.signUp({
          email:email.trim().toLowerCase(),password,
          options:{
            data:{
              full_name:fullName.trim(),account_type:accountType,
              business_name:businessName.trim(),phone:phone.trim(),
              whatsapp:whatsapp.trim(),address:address.trim()
            },
            emailRedirectTo:`${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
          }
        });
        if(error)throw error;
        if(data.session&&data.user) {
          const {error:profileError}=await supabase.from("profiles").upsert({
            id:data.user.id,full_name:fullName.trim(),phone:phone.trim()||null
          });
          if(profileError)throw profileError;
          router.push(nextPath);router.refresh();
        } else {
          setMessage(isPartner
            ?"Account created. Verify your email to continue. Your partner profile will be reviewed by Velmora before activation."
            :"Account created. Check your email to confirm your address, then sign in.");
        }
      } else {
        const {data,error}=await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
        if(error)throw error;
        const {data:roles}=await supabase.from("user_roles").select("role").eq("user_id",data.user.id);
        const roleSet=new Set((roles||[]).map(item=>item.role));
        const destination=roleSet.has("admin")?"/admin":roleSet.has("supplier")?"/supplier":roleSet.has("vendor")?"/vendor":safeNext||"/account";
        router.push(destination);router.refresh();
      }
    } catch(error) {
      setMessage(error instanceof Error?error.message:"Something went wrong. Please try again.");
    } finally {setBusy(false);}
  }

  return (
    <main className="min-h-screen bg-[#faf8f7] px-5 py-8 text-[#171719]">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
        <Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link>
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-neutral-600 hover:text-[#c9142d]"><ArrowLeft size={16}/> Back to store</Link>
      </div>
      <div className="mx-auto grid min-h-[78vh] max-w-6xl items-center gap-12 py-12 md:grid-cols-[1fr_460px]">
        <section className="hidden md:block">
          <span className="text-xs font-bold uppercase tracking-[.24em] text-[#c9142d]">A better everyday starts here</span>
          <h1 className="mt-5 max-w-xl text-6xl font-semibold leading-[1.05] tracking-[-.055em]">Your space for <span className="text-[#c9142d]">good finds.</span></h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-neutral-600">{isSignup?"Join Velmora as a customer, supplier or vendor.":"Sign in to manage your account and keep your Velmora experience in one place."}</p>
          <div className="mt-10 flex items-center gap-3 text-sm text-neutral-600"><ShieldCheck className="text-[#c9142d]" size={20}/> Secure account access powered by Velmora.</div>
        </section>
        <section className="rounded-2xl border border-neutral-200 bg-white p-7 shadow-[0_24px_80px_rgba(20,20,20,.07)] sm:p-9">
          <span className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">{isSignup?"Join Velmora":"Welcome back"}</span>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">{isSignup?"Create your account":"Sign in to Velmora"}</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-500">{isSignup?"Choose how you want to use Velmora. Supplier and vendor applications are free and require admin approval.":"Enter your email and password to continue."}</p>
          <form onSubmit={submit} className="mt-7 space-y-4">
            {isSignup&&<>
              <label className="block text-sm font-medium">Account type
                <select value={accountType} onChange={e=>setAccountType(e.target.value as AccountType)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 bg-white px-4 outline-none focus:border-[#c9142d]">
                  <option value="customer">Customer</option><option value="supplier">Supplier</option><option value="vendor">Vendor</option>
                </select>
              </label>
              <label className="block text-sm font-medium">Full name / contact person<input required autoComplete="name" maxLength={120} value={fullName} onChange={e=>setFullName(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none focus:border-[#c9142d]" placeholder="Your full name"/></label>
              {isPartner&&<>
                <label className="block text-sm font-medium">{accountType==="supplier"?"Supplier / company name":"Business / store name"}<input required maxLength={160} value={businessName} onChange={e=>setBusinessName(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none focus:border-[#c9142d]" placeholder="Registered or trading name"/></label>
                <label className="block text-sm font-medium">Phone number<input required maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none focus:border-[#c9142d]" placeholder="+234..."/></label>
                <label className="block text-sm font-medium">WhatsApp number (optional)<input maxLength={30} value={whatsapp} onChange={e=>setWhatsapp(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none focus:border-[#c9142d]" placeholder="+234..."/></label>
                <label className="block text-sm font-medium">Business address (optional)<input maxLength={300} value={address} onChange={e=>setAddress(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none focus:border-[#c9142d]" placeholder="City, state"/></label>
                <p className="rounded-lg bg-neutral-50 p-3 text-xs leading-5 text-neutral-600">{accountType==="supplier"?"Supplier applications are reviewed before supplier operations are enabled.":"Vendor registration is currently free. No subscription payment is required. Vendor access is reviewed by Velmora."}</p>
              </>}
            </>}
            <label className="block text-sm font-medium">Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none focus:border-[#c9142d]" placeholder="you@example.com"/></label>
            <label className="block text-sm font-medium">Password<input required minLength={8} type="password" autoComplete={isSignup?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-4 outline-none focus:border-[#c9142d]" placeholder="At least 8 characters"/></label>
            {message&&<p role="status" className="rounded-lg bg-red-50 px-4 py-3 text-sm leading-6 text-[#a80e25]">{message}</p>}
            <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#c9142d] px-5 font-semibold text-white transition hover:bg-[#a80e25] disabled:cursor-not-allowed disabled:opacity-60">{busy?<><LoaderCircle className="animate-spin" size={18}/> Please wait</>:<>{isSignup?"Create account":"Sign in"} <ArrowRight size={17}/></>}</button>
            {!isSignup&&<div className="text-right"><Link href="/forgot-password" className="text-xs font-semibold text-[#c9142d] hover:underline">Forgot your password?</Link></div>}
          </form>
          <p className="mt-7 text-center text-sm text-neutral-500">{isSignup?"Already have an account?":"New to Velmora?"} <Link className="font-semibold text-[#c9142d] hover:underline" href={isSignup?"/login":"/signup"}>{isSignup?"Sign in":"Create an account"}</Link></p>
          {!isSignup&&<p className="mt-5 text-center text-xs text-neutral-400">Administrator, supplier and vendor access is assigned through verified account registration and admin approval.</p>}
        </section>
      </div>
    </main>
  );
}
