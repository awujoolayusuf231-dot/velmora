import { createClient } from "@/lib/supabase/server";
import type { CatalogueProduct } from "@/components/catalogue-grid";

const BUCKET = "velmora-product-images";
const FALLBACK = "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900&q=85";

export async function getPublishedCatalogue() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("id,name,slug,price,compare_at_price,product_type,short_description,description,is_featured,category_id,stock_quantity,track_inventory,categories(name),product_images(storage_path,sort_order)")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Unable to load the Velmora catalogue: ${error.message}`);
  const productIds = (data || []).map((product) => product.id);
  const { data: reviewRows, error: reviewError } = productIds.length
    ? await supabase.from("product_reviews").select("product_id,rating").in("product_id", productIds).eq("status", "approved")
    : { data: [], error: null };
  if (reviewError) console.error("Velmora catalogue review summary query failed:", reviewError.message);
  const reviewSummary = new Map<string, { count: number; average: number }>();
  for (const review of reviewRows || []) {
    const current = reviewSummary.get(review.product_id) || { count: 0, average: 0 };
    current.average = (current.average * current.count + Number(review.rating)) / (current.count + 1);
    current.count += 1;
    reviewSummary.set(review.product_id, current);
  }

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
      stockQuantity: Number(product.stock_quantity || 0),
      trackInventory: Boolean(product.track_inventory),
      reviewCount: reviewSummary.get(product.id)?.count || 0,
      averageRating: reviewSummary.get(product.id)?.average || 0,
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
