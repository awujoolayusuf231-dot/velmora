import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProductManager } from "@/components/admin/product-manager";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=Please%20sign%20in");

  const { data: adminRole, error: roleError } = await supabase
    .from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (roleError || !adminRole) redirect("/account");

  const [productResult, categoryResult] = await Promise.all([
    supabase.from("products").select("*, categories(name), product_images(id,storage_path,alt_text,sort_order), product_variants(id,product_id,name,sku,options,price,stock_quantity,is_active)").order("created_at", { ascending: false }),
    supabase.from("categories").select("id,name").order("name", { ascending: true }),
  ]);

  if (productResult.error || categoryResult.error) {
    throw new Error(productResult.error?.message || categoryResult.error?.message || "Unable to load catalogue.");
  }

  return <ProductManager initialProducts={(productResult.data || []) as never} categories={categoryResult.data || []} />;
}
