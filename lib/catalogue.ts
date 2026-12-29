import { createClient } from "@/lib/supabase/server";
import type { CatalogueProduct } from "@/components/catalogue-grid";

const BUCKET = "velmora-product-images";
const FALLBACK = "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900&q=85";

export async function getPublishedCatalogue() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("id,name,slug,price,compare_at_price,product_type,short_description,description,is_featured,category_id,categories(name),product_images(storage_path,sort_order)")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Unable to load the Velmora catalogue: ${error.message}`);

  return (data || []).map((product): CatalogueProduct & { categoryId: string | null } => {
    const firstImage = [...(product.product_images || [])].sort((a,b)=>a.sort_order-b.sort_order)[0];
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      category: product.categories?.[0]?.name || "Uncategorised",
      categoryId: product.category_id,
      price: Number(product.price),
      compareAtPrice: product.compare_at_price == null ? null : Number(product.compare_at_price),
      description: product.short_description || product.description || "",
      image: firstImage ? supabase.storage.from(BUCKET).getPublicUrl(firstImage.storage_path).data.publicUrl : FALLBACK,
      isFeatured: product.is_featured,
      productType: product.product_type,
    };
  });
}

export async function getActiveCategories() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id,name,slug,description,image_url,sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new Error(`Unable to load Velmora collections: ${error.message}`);
  return data || [];
}
