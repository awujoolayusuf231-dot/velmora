import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function AccountPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle();
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  return (
    <main className="min-h-screen bg-[#faf8f7] px-5 py-10 text-[#171719]">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between"><Link href="/" className="text-3xl font-black tracking-[-.08em]">velmora<span className="text-[#c9142d]">.</span></Link><form action="/auth/signout" method="post"><button className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold">Sign out</button></form></header>
        <section className="mt-12 rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#c9142d]">Your account</p>
          <h1 className="mt-3 text-3xl font-semibold">Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}.</h1>
          <p className="mt-2 text-neutral-600">{user.email}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="rounded-lg bg-[#c9142d] px-5 py-3 text-sm font-semibold text-white">Continue shopping</Link>
            {role?.role === "admin" && <Link href="/admin" className="rounded-lg border border-neutral-300 px-5 py-3 text-sm font-semibold">Open admin dashboard</Link>}
          </div>
        </section>
      </div>
    </main>
  );
}
