import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SupplierManager } from "@/components/admin/supplier-manager";

export const dynamic = "force-dynamic";

export default async function AdminSuppliersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?error=Please%20sign%20in");
  const { data: role, error: roleError } = await supabase.from("user_roles")
    .select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (roleError || !role) redirect("/account");

  const [suppliers, products, sources, orders] = await Promise.all([
    supabase.from("suppliers").select("id,name,contact_name,email,phone,whatsapp,address,notes,is_active").order("name"),
    supabase.from("products").select("id,name,sku,product_type,track_inventory,stock_quantity,product_variants(id,name,sku,stock_quantity,is_active)").order("name"),
    supabase.from("product_suppliers").select("id,supplier_id,product_id,variant_id,supplier_sku,wholesale_unit_cost,lead_time_days,is_preferred,suppliers(name),products(name),product_variants(name)").order("created_at",{ascending:false}),
    supabase.from("supplier_orders").select("id,order_number,status,supplier_reference,expected_delivery_date,total_cost,created_at,suppliers(name),supplier_order_items(id,product_id,variant_id,product_name_snapshot,variant_name_snapshot,sku,quantity_ordered,quantity_received,unit_cost)").order("created_at",{ascending:false}).limit(100)
  ]);
  const error = suppliers.error || products.error || sources.error || orders.error;
  if (error) throw new Error("Unable to load supplier operations: " + error.message);

  return <SupplierManager
    initialSuppliers={(suppliers.data || []) as never}
    initialProducts={(products.data || []) as never}
    initialSources={(sources.data || []) as never}
    initialOrders={(orders.data || []) as never}
  />;
}
