"use client";

import { useMemo, useState } from "react";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  fullName: string;
  email: string;
  phone: string;
  saved: boolean;
};

export function ProfileForm({ action, fullName, email, phone, saved }: Props) {
  const [name, setName] = useState(fullName);
  const [phoneValue, setPhoneValue] = useState(phone);
  const dirty = useMemo(() => name !== fullName || phoneValue !== phone, [name, phoneValue, fullName, phone]);
  const showSaved = saved && !dirty;

  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block text-xs font-semibold text-neutral-700">Full name<input name="full_name" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className="mt-2 h-12 w-full rounded-lg border border-neutral-300 bg-white px-3.5 text-sm outline-none focus:border-[#c9142d] focus:ring-2 focus:ring-[#c9142d]/10"/></label>
      <label className="block text-xs font-semibold text-neutral-700">Email address<input value={email} readOnly className="mt-2 h-12 w-full cursor-not-allowed rounded-lg border border-neutral-200 bg-neutral-50 px-3.5 text-sm text-neutral-500"/></label>
      <label className="block text-xs font-semibold text-neutral-700">Phone number<input name="phone" type="tel" maxLength={30} value={phoneValue} onChange={(event) => setPhoneValue(event.target.value)} autoComplete="tel" placeholder="Enter your phone number" className="mt-2 h-12 w-full rounded-lg border border-neutral-300 bg-white px-3.5 text-sm outline-none focus:border-[#c9142d] focus:ring-2 focus:ring-[#c9142d]/10"/></label>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-5"><p className="text-[11px] text-neutral-400">Your details are only visible to you.</p>{showSaved ? <button type="button" disabled className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-neutral-100 px-5 py-3 text-xs font-bold text-neutral-400 opacity-75"><span aria-hidden="true">✓</span> Profile saved</button> : <button type="submit" className="rounded-lg bg-[#c9142d] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#a80e25]">Save changes</button>}</div>
    </form>
  );
}
