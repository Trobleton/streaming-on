import { HomeClient } from "@/components/HomeClient";
import { getStreamingProvider } from "@/server/providers";
import { getServerRegion } from "@/server/region";
import { buildWebsiteJsonLd } from "@/shared/seo";

export const revalidate = 3600;

export default async function HomePage() {
  const provider = getStreamingProvider();
  const region = await getServerRegion();
  const feed = await provider.getHomeFeed({ type: "all", region, providerIds: [] });
  const websiteJsonLd = buildWebsiteJsonLd();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <HomeClient
        initialFeatured={feed.featured}
        initialFeaturedList={feed.featuredList}
        initialSections={feed.sections}
        initialSource={provider.name}
        initialRegion={region}
      />
    </>
  );
}
