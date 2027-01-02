import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { absoluteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();
  const [productsResult, categoriesResult] = await Promise.all([
    supabase
      .from("products")
      .select("slug,updated_at")
      .eq("is_published", true)
      .order("updated_at", { ascending: false }),
    supabase
      .from("categories")
      .select("slug,updated_at")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  if (productsResult.error) console.error("Velmora sitemap products query failed:", productsResult.error.message);
  if (categoriesResult.error) console.error("Velmora sitemap categories query failed:", categoriesResult.error.message);

  const now = new Date();
  return [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/wholesale"), lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: absoluteUrl("/explore/collections"), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    ...(categoriesResult.data || []).map((category) => ({
      url: absoluteUrl(`/explore/collections/${category.slug}`),
      lastModified: category.updated_at ? new Date(category.updated_at) : now,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    })),
    ...(productsResult.data || []).map((product) => ({
      url: absoluteUrl(`/products/${product.slug}`),
      lastModified: product.updated_at ? new Date(product.updated_at) : now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
