import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Check, Clock3, X } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { NotificationBell } from "@/components/notification-bell";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/reviews");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (!role) redirect("/account");

  async function moderate(formData: FormData) {
    "use server";
    const id = String(formData.get("review_id") || "");
    const status = String(formData.get("status") || "");
    if (!id || !["approved", "rejected", "pending"].includes(status)) return;
    const client = await createClient();
    const { data: { user: currentUser } } = await client.auth.getUser();
    if (!currentUser) redirect("/login?next=/admin/reviews");
    const { data: admin } = await client.from("user_roles").select("role").eq("user_id", currentUser.id).eq("role", "admin").maybeSingle();
    if (!admin) redirect("/account");
    const { error } = await client.from("product_reviews").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) throw new Error("Unable to update this review.");
    revalidatePath("/admin/reviews");
    revalidatePath("/products");
  }

  const { data: reviews, error } = await supabase.from("product_reviews")
    .select("id,user_id,rating,review_text,status,created_at,products(name,slug)")
    .order("created_at", { ascending: false }).limit(150);
  if (error) throw new Error("Unable to load product reviews.");
  const userIds = [...new Set((reviews || []).map((review) => review.user_id))];
  const { data: profiles } = userIds.length ? await supabase.from("profiles").select("id,full_name").in("id", userIds) : { data: [] };
  const profileNames = new Map((profiles || []).map((profile) => [profile.id, profile.full_name]));
  const pending = (reviews || []).filter((review) => review.status === "pending").length;

  return <main className="min-h-screen bg-[#f7f6f5] text-[#171719]">
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-neutral-200 bg-white p-6 lg:flex"><Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><p className="mt-2 text-[10px] font-bold uppercase tracking-[.2em] text-neutral-400">Store administration</p><nav className="mt-12 space-y-2 text-sm font-medium"><Link href="/admin" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Overview</Link><Link href="/admin/products" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Products</Link><Link href="/admin/orders" className="block rounded-lg px-4 py-3 text-neutral-600 hover:bg-neutral-50">Orders</Link><span className="block rounded-lg bg-red-50 px-4 py-3 text-[#c9142d]">Product reviews</span></nav></aside>
    <section className="px-5 py-7 sm:px-8 lg:ml-64 lg:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Customer feedback</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Product reviews</h1><p className="mt-1 text-sm text-neutral-500">{pending} review(s) awaiting moderation.</p></div><div className="flex items-center gap-3"><NotificationBell audience="admin"/><Link href="/admin" className="text-sm font-semibold text-[#c9142d]">Back to admin</Link></div></header>
      {!reviews?.length ? <div className="mt-8 rounded-2xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">No customer reviews have been submitted yet.</div> : <div className="mt-8 space-y-4">{reviews.map((review)=><article key={review.id} className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-semibold">{review.products?.[0]?.name || "Product removed"}</p><p className="mt-1 text-xs text-neutral-500">By <Link href={`/admin/customers/${review.user_id}`} className="font-semibold text-[#c9142d] hover:underline">{profileNames.get(review.user_id) || "Velmora customer"}</Link> · {new Date(review.created_at).toLocaleDateString("en-NG",{dateStyle:"medium"})}</p><p className="mt-2 text-xs font-semibold text-[#c9142d]">{review.rating}/5 stars</p></div><span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide ${review.status==="approved" ? "bg-emerald-50 text-emerald-700" : review.status==="rejected" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>{review.status}</span></div><p className="mt-4 whitespace-pre-line text-sm leading-6 text-neutral-700">{review.review_text}</p><div className="mt-5 flex flex-wrap gap-2">{review.status!=="approved" && <form action={moderate}><input type="hidden" name="review_id" value={review.id}/><input type="hidden" name="status" value="approved"/><button className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white"><Check size={14}/> Approve</button></form>}{review.status!=="rejected" && <form action={moderate}><input type="hidden" name="review_id" value={review.id}/><input type="hidden" name="status" value="rejected"/><button className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700"><X size={14}/> Reject</button></form>}{review.status!=="pending" && <form action={moderate}><input type="hidden" name="review_id" value={review.id}/><input type="hidden" name="status" value="pending"/><button className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 px-4 py-2.5 text-xs font-semibold text-neutral-600"><Clock3 size={14}/> Return to pending</button></form>}</div></article>)}</div>}
    </section>
  </main>;
}
