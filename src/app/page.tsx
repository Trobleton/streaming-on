import { HomeClient } from "@/components/HomeClient";
import { getStreamingProvider } from "@/server/providers";
import type { HomeSection, TitleSummary } from "@/shared/schemas";
import { buildWebsiteJsonLd } from "@/shared/seo";

export const revalidate = 3600;

export default async function HomePage() {
  const provider = getStreamingProvider();
  let initialFeatured: TitleSummary | null = null;
  let initialFeaturedList: TitleSummary[] = [];
  let initialSections: HomeSection[] = [];

  try {
    const feed = await provider.getHomeFeed({
      type: "all",
      region: "US",
      providerIds: [],
    });
    initialFeatured = feed.featured;
    initialFeaturedList = feed.featuredList;
    initialSections = feed.sections;
  } catch {
    initialFeatured = null;
    initialFeaturedList = [];
    initialSections = [];
  }

  const websiteJsonLd = buildWebsiteJsonLd();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <HomeClient
        initialFeatured={initialFeatured}
        initialFeaturedList={initialFeaturedList}
        initialSections={initialSections}
        initialSource={provider.name}
        initialRegion="US"
      />
    </>
  );
}
