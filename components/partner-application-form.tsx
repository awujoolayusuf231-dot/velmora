"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function PartnerApplicationForm() {
  const router = useRouter();
  const [type, setType] = useState<"vendor" | "supplier">("vendor");
  const [business, setBusiness] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await createClient().rpc("apply_for_velmora_partner_account", {
        p_account_type: type,
        p_business_name: business.trim(),
        p_phone: phone.trim(),
        p_whatsapp: whatsapp.trim() || null,
        p_address: address.trim() || null,
      });
      if (error) throw error;
      router.push(data === "supplier" ? "/supplier" : "/vendor");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to submit your application.");
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="mt-6 space-y-4">
    <label className="block text-sm font-medium">I want to join as
      <select value={type} onChange={event => setType(event.target.value as "vendor" | "supplier")} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 bg-white px-3">
        <option value="vendor">Vendor — sell retail products</option>
        <option value="supplier">Supplier — offer wholesale products</option>
      </select>
    </label>
    <label className="block text-sm font-medium">Business / company name<input required minLength={2} maxLength={160} value={business} onChange={event => setBusiness(event.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3" placeholder="Your business name"/></label>
    <label className="block text-sm font-medium">Phone number<input required maxLength={30} value={phone} onChange={event => setPhone(event.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3" placeholder="+234..."/></label>
    <label className="block text-sm font-medium">WhatsApp number (optional)<input maxLength={30} value={whatsapp} onChange={event => setWhatsapp(event.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3"/></label>
    <label className="block text-sm font-medium">Business address (optional)<input maxLength={300} value={address} onChange={event => setAddress(event.target.value)} className="mt-2 h-12 w-full rounded-lg border border-neutral-300 px-3" placeholder="City, state"/></label>
    <p className="rounded-lg bg-neutral-50 p-3 text-xs leading-5 text-neutral-600">Registration is free. Your application will show as pending until Velmora reviews and approves it.</p>
    {message && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{message}</p>}
    <button disabled={busy} className="w-full rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Submitting application…" : "Submit application"}</button>
  </form>;
}
