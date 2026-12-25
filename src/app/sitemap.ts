import type { MetadataRoute } from "next";
import { getStreamingProvider } from "@/server/providers";
import { getSiteUrl, getTitlePath } from "@/shared/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 1,
    },
  ];

  try {
    const provider = getStreamingProvider();
    const feed = await provider.getHomeFeed({
      type: "all",
      region: "US",
      providerIds: [],
    });

    const seen = new Set<string>();
    for (const section of feed.sections) {
      for (const item of section.items) {
        const key = `${item.mediaType}:${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);

        entries.push({
          url: `${siteUrl}${getTitlePath(item.mediaType, item.id, item.title)}`,
          lastModified: now,
          changeFrequency: "daily",
          priority: 0.8,
        });
      }
    }
  } catch {
    // Return root entry even if upstream is temporarily unavailable
  }

  return entries;
}
