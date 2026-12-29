"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Notice = { id: string; title: string; body: string; href: string; read_at: string | null; created_at: string };

export function NotificationBell({ audience = "customer" }: { audience?: "customer" | "admin" }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const unread = items.filter((item) => !item.read_at).length;

  async function load() {
    setLoading(true); setError("");
    const supabase = createClient();
    const { data, error: queryError } = await supabase.from("notifications").select("id,title,body,href,read_at,created_at").eq("audience", audience).order("created_at", { ascending: false }).limit(20);
    if (queryError) setError("Notifications could not be loaded.");
    else setItems((data ?? []) as Notice[]);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  async function markAllRead() {
    const ids = items.filter((item) => !item.read_at).map((item) => item.id);
    if (!ids.length) return;
    const supabase = createClient();
    const readAt = new Date().toISOString();
    const { error: updateError } = await supabase.from("notifications").update({ read_at: readAt }).in("id", ids);
    if (!updateError) setItems((current) => current.map((item) => ids.includes(item.id) ? { ...item, read_at: readAt } : item));
  }

  return (
    <div className="relative">
      <button type="button" aria-label={"Notifications" + (unread ? ", " + unread + " unread" : "")} aria-expanded={open} onClick={() => { setOpen((value) => !value); if (!open) void load(); }} className="relative grid h-10 w-10 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-700 hover:border-[#c9142d]">
        <Bell size={18}/>
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#c9142d] px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && <div className="absolute right-0 z-[100] mt-2 w-[min(90vw,360px)] overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3"><div><p className="text-sm font-semibold">Notifications</p><p className="text-[11px] text-neutral-500">{unread} unread</p></div><button type="button" onClick={() => void markAllRead()} disabled={!unread} className="flex items-center gap-1 text-xs font-semibold text-[#c9142d] disabled:opacity-40"><CheckCheck size={14}/> Mark all read</button></div>
        <div className="max-h-[420px] overflow-y-auto">
          {loading && <p className="p-5 text-sm text-neutral-500">Loading notifications…</p>}
          {error && <p role="alert" className="p-5 text-sm text-red-600">{error}</p>}
          {!loading && !error && !items.length && <p className="p-6 text-center text-sm text-neutral-500">You’re all caught up.</p>}
          {items.map((item) => <Link key={item.id} href={item.href} onClick={async () => { if (!item.read_at) { const readAt = new Date().toISOString(); await createClient().from("notifications").update({ read_at: readAt }).eq("id", item.id); setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, read_at: readAt } : entry)); } setOpen(false); }} className={"block border-b border-neutral-100 px-4 py-3 hover:bg-neutral-50 " + (item.read_at ? "" : "bg-red-50/50")}>
            <div className="flex items-start gap-2"><span className={"mt-1.5 h-2 w-2 shrink-0 rounded-full " + (item.read_at ? "bg-neutral-200" : "bg-[#c9142d]")}/><div className="min-w-0"><p className="text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs leading-5 text-neutral-600">{item.body}</p><p className="mt-1 text-[10px] text-neutral-400">{new Date(item.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div></div>
          </Link>)}
        </div>
      </div>}
    </div>
  );
}
