import type {
  HomeSection,
  MediaType,
  ProviderAccessType,
  RegionCode,
  SearchFilterType,
  TitleDetail,
  TitleSummary,
  TrendingWindow,
  WatchAvailability,
  WatchProvider,
} from "@/shared/schemas";
import { CACHE_TTL, cacheStore } from "../cache";
import type { StreamingProvider, TitleLookup } from "./types";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

class TmdbNotFound extends Error {}

interface TmdbOffers {
  results: Record<string, TmdbRegionProvidersRaw>;
}

interface TmdbListItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  overview?: string;
}

interface TmdbProviderRaw {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
}

interface TmdbRegionProvidersRaw {
  link?: string;
  flatrate?: TmdbProviderRaw[];
  free?: TmdbProviderRaw[];
  ads?: TmdbProviderRaw[];
  rent?: TmdbProviderRaw[];
  buy?: TmdbProviderRaw[];
}

interface TmdbVideoRaw {
  key: string;
  site: string;
  type: string;
  official?: boolean;
}

interface TmdbDetailRaw extends TmdbListItem {
  tagline?: string | null;
  runtime?: number | null;
  episode_run_time?: number[];
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  genres?: { id: number; name: string }[];
  status?: string | null;
  vote_count?: number | null;
  "watch/providers"?: TmdbOffers;
  videos?: {
    results?: TmdbVideoRaw[];
  };
  recommendations?: {
    results?: TmdbListItem[];
  };
}

function pickYoutubeTrailerKey(videos?: TmdbVideoRaw[]): string | null {
  if (!videos || videos.length === 0) return null;
  const yt = videos.filter((v) => v.site === "YouTube" && Boolean(v.key));
  const best =
    yt.find((v) => v.type === "Trailer" && v.official) ??
    yt.find((v) => v.type === "Trailer") ??
    yt.find((v) => v.type === "Teaser") ??
    null;
  return best?.key ?? null;
}

function extractYear(dateStr?: string): string | null {
  if (!dateStr || dateStr.length < 4) return null;
  return dateStr.slice(0, 4);
}

function normalizeRating(voteAverage?: number): number | null {
  if (typeof voteAverage !== "number" || voteAverage <= 0) return null;
  return Math.round(voteAverage * 10) / 10;
}

function mapProviders(
  list: TmdbProviderRaw[] | undefined,
  accessType: ProviderAccessType
): WatchProvider[] {
  if (!list || list.length === 0) return [];
  const seen = new Set<number>();
  const result: WatchProvider[] = [];
  for (const item of list) {
    if (seen.has(item.provider_id)) continue;
    seen.add(item.provider_id);
    result.push({
      id: item.provider_id,
      name: item.provider_name,
      logoPath: item.logo_path ?? null,
      accessType,
    });
  }
  return result;
}

function availabilityKey({ type, id, region }: TitleLookup) {
  return `availability:tmdb:${type}:${id}:${region}`;
}

async function cacheAvailability(params: TitleLookup, offers?: TmdbOffers) {
  if (
    !offers?.results ||
    typeof offers.results !== "object" ||
    Array.isArray(offers.results)
  ) {
    throw new Error("Invalid TMDB watch providers response");
  }
  const data = offers.results[params.region];
  const free = mapProviders(data?.free, "free");
  const ads = mapProviders(data?.ads, "ads").filter(
    (ad) => !free.some((provider) => provider.id === ad.id)
  );
  const availability: WatchAvailability = {
    region: params.region,
    link: data?.link ?? null,
    stream: mapProviders(data?.flatrate, "subscription"),
    free: [...free, ...ads],
    rent: mapProviders(data?.rent, "rent"),
    buy: mapProviders(data?.buy, "buy"),
  };
  await cacheStore.set(
    availabilityKey(params),
    availability,
    CACHE_TTL.TITLE_DETAIL
  );
  return availability;
}

function mapSummary(
  item: TmdbListItem,
  fallbackType?: MediaType
): TitleSummary | null {
  const mediaType =
    item.media_type === "movie" || item.media_type === "tv"
      ? item.media_type
      : fallbackType;
  if (!mediaType) return null;

  const title = item.title ?? item.name;
  if (!title) return null;

  return {
    id: item.id,
    mediaType,
    title,
    posterPath: item.poster_path ?? null,
    backdropPath: item.backdrop_path ?? null,
    year: extractYear(item.release_date ?? item.first_air_date),
    rating: normalizeRating(item.vote_average),
    overview: item.overview ?? "",
  };
}

export class TmdbProvider implements StreamingProvider {
  readonly name = "tmdb" as const;
  private readonly apiKey: string;
  private readonly isBearerToken: boolean;
  private readonly pendingOffers = new Map<
    string,
    Promise<WatchAvailability | null>
  >();

  constructor(apiKey: string) {
    this.apiKey = apiKey.trim();
    this.isBearerToken = this.apiKey.length > 40 && this.apiKey.includes(".");
  }

  private async request<T>(
    path: string,
    params: Record<string, string> = {}
  ): Promise<T> {
    const url = new URL(`${TMDB_BASE_URL}${path}`);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (this.isBearerToken) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    } else {
      url.searchParams.set("api_key", this.apiKey);
    }

    const res = await fetch(url.toString(), {
      headers,
      next: { revalidate: 3600 },
    });

    if (res.status === 404) throw new TmdbNotFound(path);
    if (!res.ok) {
      throw new Error(`TMDB request failed (${res.status}) for ${path}`);
    }

    return (await res.json()) as T;
  }

  async search(params: {
    query: string;
    type: SearchFilterType;
    region: RegionCode;
  }): Promise<TitleSummary[]> {
    const endpoint =
      params.type === "movie"
        ? "/search/movie"
        : params.type === "tv"
          ? "/search/tv"
          : "/search/multi";

    const data = await this.request<{ results?: TmdbListItem[] }>(endpoint, {
      query: params.query,
      include_adult: "false",
      language: "en-US",
      region: params.region,
      page: "1",
    });

    const fallbackType = params.type === "all" ? undefined : params.type;
    return (data.results ?? [])
      .map((item) => mapSummary(item, fallbackType))
      .filter((item): item is TitleSummary => item !== null)
      .slice(0, 24);
  }

  async trending(params: {
    type: SearchFilterType;
    window: TrendingWindow;
    region: RegionCode;
  }): Promise<TitleSummary[]> {
    const data = await this.request<{ results?: TmdbListItem[] }>(
      `/trending/${params.type}/${params.window}`,
      {
        language: "en-US",
      }
    );

    const fallbackType = params.type === "all" ? undefined : params.type;
    return (data.results ?? [])
      .map((item) => mapSummary(item, fallbackType))
      .filter((item): item is TitleSummary => item !== null)
      .slice(0, 20);
  }

  private async fetchList(
    path: string,
    params: Record<string, string>,
    fallbackType?: MediaType,
    limit = 16
  ): Promise<TitleSummary[]> {
    try {
      const data = await this.request<{ results?: TmdbListItem[] }>(
        path,
        params
      );
      return (data.results ?? [])
        .map((item) => mapSummary(item, fallbackType))
        .filter((item): item is TitleSummary => item !== null)
        .slice(0, limit);
    } catch {
      return [];
    }
  }

  private interleave(a: TitleSummary[], b: TitleSummary[], limit = 16): TitleSummary[] {
    const out: TitleSummary[] = [];
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max && out.length < limit; i++) {
      if (a[i]) out.push(a[i]);
      if (b[i] && out.length < limit) out.push(b[i]);
    }
    return out;
  }

  async getAvailability(params: TitleLookup): Promise<WatchAvailability | null> {
    const key = availabilityKey(params);
    const cached = await cacheStore.get<WatchAvailability>(key);
    if (cached) return cached;

    const pending = this.pendingOffers.get(key);
    if (pending) return pending;

    const request = this.request<TmdbOffers>(
      `/${params.type}/${params.id}/watch/providers`
    )
      .then((offers) => cacheAvailability(params, offers))
      .catch((error) => {
        if (error instanceof TmdbNotFound) return null;
        throw error;
      })
      .finally(() => this.pendingOffers.delete(key));
    this.pendingOffers.set(key, request);
    return request;
  }

  private async hasWatchOffers(params: TitleLookup): Promise<boolean> {
    try {
      const offers = await this.getAvailability(params);
      if (!offers) return false;
      return [offers.stream, offers.free, offers.rent, offers.buy].some(
        (providers) => providers.length > 0
      );
    } catch {
      return false;
    }
  }

  async getHomeFeed(params: {
    type: SearchFilterType;
    region: RegionCode;
    providerIds: number[];
  }): Promise<{
    featured: TitleSummary | null;
    featuredList: TitleSummary[];
    sections: HomeSection[];
  }> {
    const includeMovies = params.type === "all" || params.type === "movie";
    const includeTv = params.type === "all" || params.type === "tv";
    const providerQuery = params.providerIds.join("|");

    const [
      trendingItems,
      onServicesMovies,
      onServicesTv,
      popularMovies,
      airingTv,
      topMovies,
      topTv,
    ] = await Promise.all([
      this.trending({
        type: params.type,
        window: "day",
        region: params.region,
      }),
      providerQuery && includeMovies
        ? this.fetchList(
            "/discover/movie",
            {
              language: "en-US",
              sort_by: "popularity.desc",
              watch_region: params.region,
              with_watch_providers: providerQuery,
              with_watch_monetization_types: "flatrate|free|ads",
              include_adult: "false",
              page: "1",
            },
            "movie",
            12
          )
        : Promise.resolve([]),
      providerQuery && includeTv
        ? this.fetchList(
            "/discover/tv",
            {
              language: "en-US",
              sort_by: "popularity.desc",
              watch_region: params.region,
              with_watch_providers: providerQuery,
              with_watch_monetization_types: "flatrate|free|ads",
              include_adult: "false",
              page: "1",
            },
            "tv",
            12
          )
        : Promise.resolve([]),
      includeMovies
        ? this.fetchList(
            "/movie/popular",
            { language: "en-US", region: params.region, page: "1" },
            "movie",
            16
          )
        : Promise.resolve([]),
      includeTv
        ? this.fetchList(
            "/tv/on_the_air",
            { language: "en-US", page: "1" },
            "tv",
            16
          )
        : Promise.resolve([]),
      includeMovies
        ? this.fetchList(
            "/movie/top_rated",
            { language: "en-US", region: params.region, page: "1" },
            "movie",
            12
          )
        : Promise.resolve([]),
      includeTv
        ? this.fetchList(
            "/tv/top_rated",
            { language: "en-US", page: "1" },
            "tv",
            12
          )
        : Promise.resolve([]),
    ]);

    // Pick up to 5 watchable titles with backdrops for the Featured hero so
    // users never click a hero CTA only to find zero watch options.
    const backdropCandidates = [
      ...trendingItems,
      ...popularMovies,
      ...airingTv,
    ].filter((item, idx, arr) => {
      if (!item.backdropPath) return false;
      return (
        arr.findIndex(
          (other) =>
            other.mediaType === item.mediaType && other.id === item.id
        ) === idx
      );
    });

    const checkBatch = backdropCandidates.slice(0, 12);
    const offerChecks = await Promise.all(
      checkBatch.map((item) =>
        this.hasWatchOffers({
          type: item.mediaType,
          id: item.id,
          region: params.region,
        })
      )
    );

    const watchableFeatured = checkBatch
      .filter((_, idx) => offerChecks[idx])
      .slice(0, 5);

    const featuredList =
      watchableFeatured.length > 0
        ? watchableFeatured
        : backdropCandidates.slice(0, 5);

    const featured = featuredList[0] ?? trendingItems[0] ?? null;

    const sections: HomeSection[] = [];

    if (trendingItems.length > 0) {
      sections.push({
        id: "trending",
        title: "Trending today",
        subtitle: "Most searched movies and shows right now",
        items: trendingItems,
      });
    }

    const onYourServices =
      params.type === "movie"
        ? onServicesMovies
        : params.type === "tv"
          ? onServicesTv
          : this.interleave(onServicesMovies, onServicesTv, 16);

    if (onYourServices.length > 0) {
      sections.push({
        id: "on_your_services",
        title: "Streaming on your services",
        subtitle: `Included right now on your selected services in ${params.region}`,
        accent: "services",
        items: onYourServices.map((item) => ({
          ...item,
          streamProviderIds: params.providerIds,
        })),
      });
    }

    if (popularMovies.length > 0) {
      sections.push({
        id: "popular_movies",
        title: "Popular movies",
        subtitle: "What viewers are watching most this week",
        items: popularMovies,
      });
    }

    if (airingTv.length > 0) {
      sections.push({
        id: "airing_tv",
        title: "TV shows with new episodes",
        subtitle: "Currently airing and returning series",
        items: airingTv,
      });
    }

    const topRated =
      params.type === "movie"
        ? topMovies
        : params.type === "tv"
          ? topTv
          : this.interleave(topMovies, topTv, 16);

    if (topRated.length > 0) {
      sections.push({
        id: "top_rated",
        title: "Critically acclaimed",
        subtitle: "Highest-rated picks worth your evening",
        items: topRated,
      });
    }

    return { featured, featuredList, sections };
  }

  async getTitleDetail(params: TitleLookup): Promise<TitleDetail | null> {
    try {
      const key = availabilityKey(params);
      const cached =
        (await cacheStore.get<WatchAvailability>(key)) ??
        (await this.pendingOffers.get(key));
      const data = await this.request<TmdbDetailRaw>(
        `/${params.type}/${params.id}`,
        {
          language: "en-US",
          append_to_response: cached
            ? "recommendations,videos"
            : "watch/providers,recommendations,videos",
        }
      );

      const summary = mapSummary(data, params.type);
      if (!summary || data.id !== params.id || typeof summary.title !== "string") {
        throw new Error("Invalid TMDB title response");
      }
      const availability =
        cached ?? (await cacheAvailability(params, data["watch/providers"]));

      const recommendations = (data.recommendations?.results ?? [])
        .map((item) => mapSummary(item, params.type))
        .filter((item): item is TitleSummary => item !== null)
        .slice(0, 12);

      return {
        ...summary,
        streamProviderIds: availability.stream.map((p) => p.id),
        tagline: data.tagline || null,
        runtimeMinutes:
          data.runtime ?? data.episode_run_time?.[0] ?? null,
        seasonCount: data.number_of_seasons ?? null,
        episodeCount: data.number_of_episodes ?? null,
        genres: (data.genres ?? []).map((g) => g.name),
        status: data.status ?? null,
        voteCount:
          typeof data.vote_count === "number" && data.vote_count > 0
            ? data.vote_count
            : null,
        trailerKey: pickYoutubeTrailerKey(data.videos?.results),
        recommendations,
        availability,
      };
    } catch (error) {
      if (error instanceof TmdbNotFound) return null;
      throw error;
    }
  }
}
