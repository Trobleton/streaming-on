import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/shared/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/movie/", "/tv/"],
        disallow: ["/api/", "/watchlist"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
