"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { CheckCircle2, LoaderCircle } from "lucide-react";

export function CustomerDeliveryConfirmation({orderId}:{orderId:string}) {
 const router=useRouter();
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 async function confirm(){setBusy(true);setMessage("");try{const sb=createClient();const{error}=await sb.rpc("confirm_velmora_delivery",{p_order_id:orderId});if(error)throw error;setMessage("Thank you. Delivery has been confirmed.");router.refresh();}catch(err){setMessage(err instanceof Error?err.message:"Could not confirm delivery. Please contact Velmora.");}finally{setBusy(false);}}
 return <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4"><div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 shrink-0 text-emerald-700" size={19}/><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-emerald-900">Have you received your order?</p><p className="mt-1 text-xs leading-5 text-emerald-800">Confirm only after the parcel is physically with you. This updates your order record and enables product reviews.</p><button type="button" disabled={busy} onClick={()=>void confirm()} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{busy&&<LoaderCircle size={14} className="animate-spin"/>}Confirm delivery received</button>{message&&<p role="status" className="mt-2 text-xs text-emerald-900">{message}</p>}</div></div></div>;
}
