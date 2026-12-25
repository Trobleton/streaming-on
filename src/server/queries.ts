import { cache } from "react";
import type { MediaType, RegionCode, TitleDetail } from "@/shared/schemas";
import { CACHE_TTL, cacheStore } from "./cache";
import { getStreamingProvider } from "./providers";

/**
 * Per-request deduplicated (React `cache`) + server-cached (`cacheStore`)
 * title lookup so `generateMetadata()` and page rendering share a single
 * upstream TMDB call per request.
 */
export const getCachedTitleDetail = cache(
  async (
    type: MediaType,
    id: number,
    region: RegionCode = "US"
  ): Promise<{ title: TitleDetail | null; source: "tmdb" | "demo"; cacheHit: boolean }> => {
    const provider = getStreamingProvider();
    const cacheKey = `title-detail:${provider.name}:${type}:${id}:${region}`;

    const cached = await cacheStore.get<TitleDetail>(cacheKey);
    if (cached) {
      return { title: cached, source: provider.name, cacheHit: true };
    }

    const title = await provider.getTitleDetail({ type, id, region });
    if (title) {
      await cacheStore.set(cacheKey, title, CACHE_TTL.TITLE_DETAIL);
    }

    return { title, source: provider.name, cacheHit: false };
  }
);
