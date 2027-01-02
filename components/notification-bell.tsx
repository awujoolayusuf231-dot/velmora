"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Notice = { id: string; title: string; body: string; href: string; read_at: string | null; created_at: string };

export function NotificationBell({ audience = "customer" }: { audience?: "customer" | "admin" | "vendor" }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const unread = items.filter((item) => !item.read_at).length;

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | undefined;

    async function load(userId?: string) {
      setLoading(true);
      setError("");
      const id = userId ?? (await supabase.auth.getUser()).data.user?.id;
      if (!id) {
        if (active) { setItems([]); setSignedIn(false); setLoading(false); }
        return;
      }
      const { data, error: queryError } = await supabase
        .from("notifications")
        .select("id,title,body,href,read_at,created_at")
        .eq("user_id", id)
        .eq("audience", audience)
        .order("created_at", { ascending: false })
        .limit(30);
      if (!active) return;
      setSignedIn(true);
      if (queryError) setError("Notifications could not be loaded.");
      else setItems((data ?? []) as Notice[]);
      setLoading(false);
    }

    async function start() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) return;
      setSignedIn(true);
      await load(user.id);
      if (!active) return;
      channel = supabase
        .channel("velmora-notifications-" + user.id + "-" + audience)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: "user_id=eq." + user.id }, () => { void load(user.id); })
        .subscribe();
    }
    void start();

    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const poll = window.setInterval(refresh, 20000);

    return () => {
      active = false;
      window.clearInterval(poll);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [audience]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  async function markAllRead() {
    const ids = items.filter((item) => !item.read_at).map((item) => item.id);
    if (!ids.length) return;
    const readAt = new Date().toISOString();
    const { error } = await createClient().from("notifications").update({ read_at: readAt }).in("id", ids);
    if (!error) setItems((current) => current.map((item) => ids.includes(item.id) ? { ...item, read_at: readAt } : item));
  }

  async function markOneRead(item: Notice) {
    if (item.read_at) return;
    const readAt = new Date().toISOString();
    const { error } = await createClient().from("notifications").update({ read_at: readAt }).eq("id", item.id);
    if (!error) setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, read_at: readAt } : entry));
  }

  if (!signedIn) return null;

  return (
    <div ref={rootRef} className="relative">
      <button type="button" aria-label={"Notifications" + (unread ? ", " + unread + " unread" : "")} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition hover:border-[#c9142d] hover:text-[#c9142d]">
        <Bell size={18}/>{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#c9142d] px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && <div className="fixed left-1/2 top-[72px] z-[100] max-h-[min(52dvh,340px)] w-[min(320px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-[0_14px_38px_rgba(0,0,0,.16)] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[360px] sm:w-[320px] sm:translate-x-0">
        <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-3.5 py-2.5"><div><p className="text-sm font-semibold">Notifications</p><p className="mt-0.5 text-[11px] text-neutral-500">{unread} unread</p></div><button type="button" onClick={() => void markAllRead()} disabled={!unread} className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#c9142d] disabled:opacity-40"><CheckCheck size={14}/> Mark all read</button></div>
        <div className="max-h-[min(44dvh,280px)] overflow-y-auto overscroll-contain sm:max-h-[300px]">
          {loading && <p className="p-5 text-sm text-neutral-500">Loading notifications…</p>}
          {error && <p role="alert" className="p-5 text-sm text-red-600">{error}</p>}
          {!loading && !error && !items.length && <p className="p-7 text-center text-sm text-neutral-500">You’re all caught up.</p>}
          {items.map((item)=><Link key={item.id} href={item.href} onClick={() => { void markOneRead(item); setOpen(false); }} className={"block border-b border-neutral-100 px-3.5 py-2.5 transition hover:bg-neutral-50 " + (item.read_at ? "" : "bg-red-50/50")}>
            <div className="flex items-start gap-2.5"><span className={"mt-1.5 h-2 w-2 shrink-0 rounded-full " + (item.read_at ? "bg-neutral-200" : "bg-[#c9142d]")}/><div className="min-w-0"><p className="break-words text-sm font-semibold">{item.title}</p><p className="mt-1 break-words text-xs leading-5 text-neutral-600">{item.body}</p><p className="mt-1.5 text-[10px] text-neutral-400">{new Date(item.created_at).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"})}</p></div></div>
          </Link>)}
        </div>
      </div>}
    </div>
  );
}

export function NotificationBadge() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | undefined;

    async function refresh(userId?: string) {
      const id = userId ?? (await supabase.auth.getUser()).data.user?.id;
      if (!id) { if (active) setCount(0); return; }
      const { count: unreadCount, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", id)
        .eq("audience", "customer")
        .is("read_at", null);
      if (active && !error) setCount(unreadCount ?? 0);
    }

    async function start() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) return;
      await refresh(user.id);
      if (!active) return;
      channel = supabase
        .channel("velmora-order-badge-" + user.id)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: "user_id=eq." + user.id }, () => { void refresh(user.id); })
        .subscribe();
    }
    void start();
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const poll = window.setInterval(onVisible, 20000);
    return () => {
      active = false;
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      if (channel) void supabase.removeChannel(channel);
    };
  }, []);

  if (!count) return null;
  return <span aria-label={count + " unread notifications"} className="absolute -right-[9px] -top-[9px] z-10 grid h-6 min-w-6 place-items-center rounded-full border-[2.5px] border-white bg-[#c9142d] px-1 text-[11px] font-extrabold leading-none text-white shadow-[0_1px_4px_rgba(0,0,0,.28)]">{count > 9 ? "9+" : count}</span>;
}
