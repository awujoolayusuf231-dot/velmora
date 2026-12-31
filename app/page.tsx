import { Storefront } from "@/components/storefront";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const IMAGE_BUCKET = "velmora-product-images";
const FALLBACK_PRODUCT_IMAGE =
  "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=900&q=85";

export default async function HomePage() {
  const supabase = await createClient();

  const [productResult, categoryResult] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id,name,slug,price,compare_at_price,product_type,stock_quantity,track_inventory,short_description,description,is_featured,created_at,supplier_id,minimum_order_quantity,categories(name),product_images(storage_path,alt_text,sort_order),product_variants(id,name,price,stock_quantity)",
      )
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("categories")
      .select("id,name,slug,image_url,sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (productResult.error) {
    console.error("Velmora storefront products could not be loaded:", productResult.error.message);
    throw new Error("The product catalogue is temporarily unavailable.");
  }

  if (categoryResult.error) {
    console.error("Velmora storefront categories could not be loaded:", categoryResult.error.message);
    throw new Error("The product collections are temporarily unavailable.");
  }

  const productIds = (productResult.data || []).map((product) => product.id);
  const { data: reviewRows, error: reviewError } = productIds.length
    ? await supabase.from("product_reviews").select("product_id,rating").in("product_id", productIds).eq("status", "approved")
    : { data: [], error: null };
  if (reviewError) console.error("Velmora storefront review summary query failed:", reviewError.message);
  const reviewSummary = new Map<string, { count: number; average: number }>();
  for (const review of reviewRows || []) {
    const current = reviewSummary.get(review.product_id) || { count: 0, average: 0 };
    current.average = (current.average * current.count + Number(review.rating)) / (current.count + 1);
    current.count += 1;
    reviewSummary.set(review.product_id, current);
  }

  const products = (productResult.data || []).map((product) => {
    const images = [...(product.product_images || [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    );
    const firstImage = images[0];
    const image = firstImage
      ? supabase.storage.from(IMAGE_BUCKET).getPublicUrl(firstImage.storage_path).data.publicUrl
      : FALLBACK_PRODUCT_IMAGE;

    return {
      id: product.id,
      slug: product.slug,
      name: product.name,
      category: product.categories?.[0]?.name || "Uncategorised",
      price: Number(product.price),
      image,
      description: product.short_description || product.description || "",
      compareAtPrice: product.compare_at_price == null ? null : Number(product.compare_at_price),
      stockQuantity: Number(product.stock_quantity || 0),
      trackInventory: Boolean(product.track_inventory),
      reviewCount: reviewSummary.get(product.id)?.count || 0,
      averageRating: reviewSummary.get(product.id)?.average || 0,
      is_featured: product.is_featured,
      supplier_id: product.supplier_id,
      minimum_order_quantity: Number(product.minimum_order_quantity || 1),
      variants: (product.product_variants || []).map((variant) => ({ id: variant.id, name: variant.name, price: variant.price == null ? null : Number(variant.price), stock_quantity: variant.stock_quantity })),
    };
  });

  return (
    <Storefront
      initialProducts={products}
      categories={categoryResult.data || []}
      supplierProducts={products.filter((product) => Boolean(product.supplier_id))}
    />
  );
}
