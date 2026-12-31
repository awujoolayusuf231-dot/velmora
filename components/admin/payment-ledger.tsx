"use client";

import { useMemo, useState } from "react";
import { Download, Search, ShieldCheck, Clock3, RotateCcw, Banknote } from "lucide-react";

type Payment = {
  id: string; order_id: string; provider: string; provider_reference: string | null;
  amount: number; currency: string; status: string; paid_at: string | null; created_at: string;
  order: { id: string; order_number: string; customer_name: string; customer_email: string } | null;
};
type Refund = {
  id: string; payment_id: string; order_id: string; refund_reference: string; amount: number;
  currency: string; status: string; customer_note: string | null; merchant_note: string | null;
  provider_refund_id: number | null; created_at: string; processed_at: string | null;
};
const money = (value: number, currency = "NGN") => new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
const date = (value: string | null) => value ? new Date(value).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "—";
const statusClass = (status: string) => status === "successful" || status === "processed" ? "bg-emerald-50 text-emerald-700" : status === "refunded" ? "bg-violet-50 text-violet-700" : status === "pending" || status === "initiating" || status === "processing" ? "bg-amber-50 text-amber-800" : status === "needs-attention" || status === "review_required" ? "bg-orange-50 text-orange-800" : "bg-neutral-100 text-neutral-600";

export function PaymentLedger({ initialPayments, initialRefunds }: { initialPayments: Payment[]; initialRefunds: Refund[] }) {
  const [payments] = useState(initialPayments);
  const [refunds] = useState(initialRefunds);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [provider, setProvider] = useState("all");
  const filtered = useMemo(() => payments.filter((p) => {
    const term = search.trim().toLowerCase();
    const matches = !term || [p.provider_reference, p.order?.order_number, p.order?.customer_name, p.order?.customer_email].join(" ").toLowerCase().includes(term);
    return matches && (status === "all" || p.status === status) && (provider === "all" || p.provider === provider);
  }), [payments, search, status, provider]);
  const total = (key: string) => payments.filter((p) => p.status === key).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const processedRefunds = refunds.filter(r => r.status === "processed");
  const processedRefundTotal = processedRefunds.reduce((sum,r)=>sum+Number(r.amount||0),0);
  const exportCsv = () => {
    const headers = ["Created at","Order","Customer","Email","Provider","Reference","Amount","Currency","Status","Paid at"];
    const values = filtered.map((p) => [p.created_at,p.order?.order_number,p.order?.customer_name,p.order?.customer_email,p.provider,p.provider_reference,p.amount,p.currency,p.status,p.paid_at]);
    const csv = [headers, ...values].map((row) => row.map((v) => '"' + String(v ?? "").replaceAll('"','""') + '"').join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "velmora-payment-ledger.csv"; anchor.click(); URL.revokeObjectURL(url);
  };
  const metrics = [
    { label: "Successful payments", value: payments.filter((p) => p.status === "successful").length, amount: total("successful"), Icon: ShieldCheck },
    { label: "Pending payments", value: payments.filter((p) => p.status === "pending").length, amount: total("pending"), Icon: Clock3 },
    { label: "Processed refunds", value: processedRefunds.length, amount: processedRefundTotal, Icon: RotateCcw },
    { label: "All payment attempts", value: payments.length, amount: payments.reduce((s,p)=>s+Number(p.amount||0),0), Icon: Banknote },
  ];
  const paymentById = new Map(payments.map(p=>[p.id,p]));
  return <div className="space-y-6">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({label,value,amount,Icon})=><section key={label} className="rounded-2xl border border-neutral-200 bg-white p-5"><div className="flex items-center justify-between"><span className="text-sm text-neutral-500">{label}</span><Icon size={19} className="text-[#c9142d]"/></div><p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-xs text-neutral-500">{money(amount)}</p></section>)}</div>
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Transaction history</h2><p className="mt-1 text-xs text-neutral-500">Showing the latest {payments.length} payment records.</p></div><button type="button" onClick={exportCsv} className="inline-flex items-center gap-2 border border-neutral-300 px-3 py-2 text-xs font-semibold"><Download size={15}/> Export CSV</button></div>
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_180px]"><label className="relative"><Search size={16} className="absolute left-3 top-3 text-neutral-400"/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search reference, order or customer" className="h-10 w-full border border-neutral-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#c9142d]"/></label><select value={status} onChange={(e)=>setStatus(e.target.value)} className="h-10 border border-neutral-300 bg-white px-3 text-sm"><option value="all">All payment statuses</option>{["successful","pending","failed","abandoned","refunded"].map((s)=><option key={s} value={s}>{s}</option>)}</select><select value={provider} onChange={(e)=>setProvider(e.target.value)} className="h-10 border border-neutral-300 bg-white px-3 text-sm"><option value="all">All providers</option>{[...new Set(payments.map(p=>p.provider))].map((p)=><option key={p} value={p}>{p}</option>)}</select></div>
      <p className="mt-4 text-xs text-neutral-500">{filtered.length} matching transaction(s)</p>
      <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="border-y border-neutral-100 bg-neutral-50 text-[11px] uppercase tracking-wide text-neutral-500"><tr><th className="px-3 py-3">Transaction / order</th><th className="px-3 py-3">Customer</th><th className="px-3 py-3">Provider reference</th><th className="px-3 py-3">Amount</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Paid / created</th></tr></thead><tbody className="divide-y divide-neutral-100">{filtered.map((p)=><tr key={p.id} className="align-top"><td className="px-3 py-3"><strong>{p.order?.order_number || "Order unavailable"}</strong><p className="mt-1 text-[11px] text-neutral-400">{p.provider}</p></td><td className="px-3 py-3">{p.order?.customer_name || "—"}<p className="mt-1 text-[11px] text-neutral-400">{p.order?.customer_email || ""}</p></td><td className="max-w-[190px] break-all px-3 py-3 text-xs text-neutral-600">{p.provider_reference || "Not assigned"}</td><td className="px-3 py-3 font-semibold">{money(Number(p.amount),p.currency)}</td><td className="px-3 py-3"><span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + statusClass(p.status)}>{p.status}</span></td><td className="px-3 py-3 text-xs text-neutral-500">{p.paid_at ? date(p.paid_at) : date(p.created_at)}</td></tr>)}</tbody></table></div>
      {!filtered.length && <p className="py-10 text-center text-sm text-neutral-500">No transactions match these filters.</p>}
    </section>
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">Refund activity</h2><p className="mt-1 text-xs text-neutral-500">Refunds are tracked separately from the original payment.</p></div><span className="text-xs font-semibold text-neutral-600">{refunds.length} refund record(s) · {money(processedRefundTotal)} processed</span></div>
      {refunds.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-y border-neutral-100 bg-neutral-50 text-[11px] uppercase tracking-wide text-neutral-500"><tr><th className="px-3 py-3">Refund reference</th><th className="px-3 py-3">Order / payment</th><th className="px-3 py-3">Amount</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Requested / processed</th></tr></thead><tbody className="divide-y divide-neutral-100">{refunds.map(r=>{const p=paymentById.get(r.payment_id);return <tr key={r.id}><td className="px-3 py-3"><strong className="break-all text-xs">{r.refund_reference}</strong>{r.provider_refund_id ? <p className="mt-1 text-[10px] text-neutral-400">Paystack ID: {r.provider_refund_id}</p> : null}</td><td className="px-3 py-3">{p?.order?.order_number || "Order"}<p className="mt-1 break-all text-[10px] text-neutral-400">{p?.provider_reference || "Original reference unavailable"}</p></td><td className="px-3 py-3 font-semibold">{money(Number(r.amount),r.currency)}</td><td className="px-3 py-3"><span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + statusClass(r.status)}>{r.status.replaceAll("_"," ")}</span></td><td className="px-3 py-3 text-xs text-neutral-500">{date(r.created_at)}<p className="mt-1 text-[10px]">Processed: {date(r.processed_at)}</p></td></tr>})}</tbody></table></div> : <p className="mt-4 rounded-xl bg-neutral-50 p-6 text-center text-sm text-neutral-500">No refunds have been recorded yet.</p>}
    </section>
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900"><strong>Refund control:</strong> Refund records are shown separately and processed totals count only Paystack-confirmed processed refunds. Refund initiation remains disabled until the secure approval and reconciliation workflow is completed.</p>
  </div>;
}
