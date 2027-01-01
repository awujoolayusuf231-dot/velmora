"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Row = {
  id: string;
  order_id: string;
  order_item_id: string | null;
  user_id: string;
  request_type: string;
  reason: string;
  customer_note: string | null;
  status: string;
  admin_note: string | null;
  created_at: string;
  order?: { order_number: string; customer_name: string; customer_email: string } | null;
};

const statuses = ["submitted", "under_review", "approved", "rejected", "item_received", "refund_pending", "refunded", "closed"];

export function ReturnRequestManager({ initialRows }: { initialRows: Row[] }) {
  const [rows, setRows] = useState(initialRows);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  async function save(row: Row, status: string, note: string) {
    setBusy(row.id);
    setNotice("");
    try {
      const sb = createClient();
      const { data: { user } } = await sb.auth.getUser();
      const { data, error } = await sb.from("return_requests").update({
        status,
        admin_note: note.trim() || null,
        reviewed_by: user?.id || null,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", row.id).select("id,status,admin_note").single();
      if (error) throw error;
      setRows((current) => current.map((item) => item.id === row.id ? { ...item, ...data } : item));
      setNotice("Request updated. The customer has been notified.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Unable to update request.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      {notice && <p role="status" className="rounded-lg bg-neutral-100 p-3 text-sm">{notice}</p>}
      {rows.length ? rows.map((row) => (
        <article key={row.id} className="rounded-2xl border border-neutral-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#c9142d]">{row.order?.order_number || "Order"}</p>
              <h2 className="mt-1 font-semibold">{row.order?.customer_name || "Customer"} · {row.request_type}</h2>
              <p className="mt-1 text-xs text-neutral-500">{row.order?.customer_email || ""} · {new Date(row.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p>
            </div>
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold capitalize">{row.status.replaceAll("_", " ")}</span>
          </div>
          <p className="mt-3 text-sm capitalize text-neutral-700">Reason: {row.reason.replaceAll("_", " ")}</p>
          {row.customer_note && <p className="mt-2 rounded-lg bg-neutral-50 p-3 text-sm leading-5 text-neutral-600">{row.customer_note}</p>}
          <RequestEditor row={row} busy={busy === row.id} onSave={save} />
        </article>
      )) : <p className="rounded-xl bg-white p-8 text-center text-sm text-neutral-500">No customer return or refund requests yet.</p>}
    </div>
  );
}

function RequestEditor({ row, busy, onSave }: { row: Row; busy: boolean; onSave: (row: Row, status: string, note: string) => void }) {
  const [status, setStatus] = useState(row.status);
  const [note, setNote] = useState(row.admin_note || "");

  return (
    <div className="mt-4 grid gap-3 border-t border-neutral-100 pt-4 sm:grid-cols-[1fr_1.5fr_auto]">
      <label className="text-xs font-semibold">
        Request status
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1.5 h-10 w-full border border-neutral-300 bg-white px-2 text-sm font-normal">
          {statuses.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold">
        Message to customer
        <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1500} rows={2} className="mt-1.5 w-full border border-neutral-300 p-2 text-sm font-normal" />
      </label>
      <button type="button" disabled={busy} onClick={() => onSave(row, status, note)} className="self-end rounded-lg bg-[#c9142d] px-4 py-3 text-xs font-semibold text-white disabled:opacity-50">
        {busy ? "Saving…" : "Save update"}
      </button>
    </div>
  );
}
