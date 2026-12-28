import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://velmora-git-main-awujoolayusuf231-6747s-projects.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin/", "/account/", "/api/"] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}