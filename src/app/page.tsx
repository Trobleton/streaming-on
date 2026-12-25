import { HomeClient } from "@/components/HomeClient";
import { getStreamingProvider } from "@/server/providers";
import { getServerRegion } from "@/server/region";
import type { HomeSection, TitleSummary } from "@/shared/schemas";
import { buildWebsiteJsonLd } from "@/shared/seo";

export const revalidate = 3600;

export default async function HomePage() {
  const region = await getServerRegion();
  const provider = getStreamingProvider();
  let initialFeatured: TitleSummary | null = null;
  let initialSections: HomeSection[] = [];

  try {
    const feed = await provider.getHomeFeed({
      type: "all",
      region,
      providerIds: [],
    });
    initialFeatured = feed.featured;
    initialSections = feed.sections;
  } catch {
    initialFeatured = null;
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
        initialSections={initialSections}
        initialSource={provider.name}
        initialRegion={region}
      />
    </>
  );
}
