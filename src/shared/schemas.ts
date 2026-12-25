import { z } from "zod";

export const MediaTypeSchema = z.enum(["movie", "tv"]);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const SearchFilterTypeSchema = z.enum(["all", "movie", "tv"]);
export type SearchFilterType = z.infer<typeof SearchFilterTypeSchema>;

export const TrendingWindowSchema = z.enum(["day", "week"]);
export type TrendingWindow = z.infer<typeof TrendingWindowSchema>;

export const SUPPORTED_REGIONS = [
  { code: "US", label: "United States" },
  { code: "CA", label: "Canada" },
  { code: "GB", label: "United Kingdom" },
  { code: "AU", label: "Australia" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
  { code: "JP", label: "Japan" },
  { code: "BR", label: "Brazil" },
  { code: "MX", label: "Mexico" },
  { code: "IN", label: "India" },
] as const;

export const RegionCodeSchema = z.enum([
  "US",
  "CA",
  "GB",
  "AU",
  "DE",
  "FR",
  "JP",
  "BR",
  "MX",
  "IN",
]);
export type RegionCode = z.infer<typeof RegionCodeSchema>;

export const ProviderAccessTypeSchema = z.enum([
  "free",
  "ads",
  "subscription",
  "rent",
  "buy",
]);
export type ProviderAccessType = z.infer<typeof ProviderAccessTypeSchema>;

export const WatchProviderSchema = z.object({
  id: z.number(),
  name: z.string(),
  logoPath: z.string().nullable(),
  accessType: ProviderAccessTypeSchema.optional(),
  url: z.string().nullable().optional(),
});
export type WatchProvider = z.infer<typeof WatchProviderSchema>;

/**
 * Curated major streaming services using official TMDB / JustWatch provider IDs.
 * Used for the zero-auth "My Services" selector and availability matching.
 */
export const POPULAR_SERVICES: readonly (WatchProvider & {
  accentColor: string;
  shortName: string;
})[] = [
  {
    id: 8,
    name: "Netflix",
    shortName: "Netflix",
    logoPath: "/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg",
    accentColor: "#E50914",
  },
  {
    id: 1899,
    name: "Max",
    shortName: "Max",
    logoPath: "/jbe4gVSfRlbPTdESXhEKpornsfu.jpg",
    accentColor: "#002BE7",
  },
  {
    id: 337,
    name: "Disney+",
    shortName: "Disney+",
    logoPath: "/97yvRBw1GzX7fXprcF80er19ot.jpg",
    accentColor: "#113CCF",
  },
  {
    id: 15,
    name: "Hulu",
    shortName: "Hulu",
    logoPath: "/bxBlRPEPpMVDc4jMhSrTf2339DW.jpg",
    accentColor: "#1CE783",
  },
  {
    id: 9,
    name: "Amazon Prime Video",
    shortName: "Prime Video",
    logoPath: "/pvske1MyAoymrs5bguRfVqYiM9a.jpg",
    accentColor: "#00A8E1",
  },
  {
    id: 350,
    name: "Apple TV+",
    shortName: "Apple TV+",
    logoPath: "/2E03IAZsX4ZaUqM7tXlctEPMGWS.jpg",
    accentColor: "#A3AAAE",
  },
  {
    id: 386,
    name: "Peacock",
    shortName: "Peacock",
    logoPath: "/2aGrp1xw3qhwCYvNGAJZPdjfeeX.jpg",
    accentColor: "#F5B800",
  },
  {
    id: 531,
    name: "Paramount+",
    shortName: "Paramount+",
    logoPath: "/h5DcR0J2EESLitnhR8xLG1QymTE.jpg",
    accentColor: "#0064FF",
  },
  {
    id: 283,
    name: "Crunchyroll",
    shortName: "Crunchyroll",
    logoPath: "/fzN5Jok5Ig1eJ7gyNGoMhnLSCfh.jpg",
    accentColor: "#F47521",
  },
  {
    id: 73,
    name: "Tubi",
    shortName: "Tubi",
    logoPath: "/zLYr7OPvpskMA4S79E3vlCi71iC.jpg",
    accentColor: "#FA382F",
  },
] as const;

export const TitleSummarySchema = z.object({
  id: z.number(),
  mediaType: MediaTypeSchema,
  title: z.string(),
  posterPath: z.string().nullable(),
  backdropPath: z.string().nullable(),
  year: z.string().nullable(),
  rating: z.number().nullable(),
  overview: z.string(),
  streamProviderIds: z.array(z.number()).optional(),
  /** False when checked and zero stream, free, rent, or buy offers exist in region */
  hasAnyOffer: z.boolean().optional(),
});
export type TitleSummary = z.infer<typeof TitleSummarySchema>;

export const WatchAvailabilitySchema = z.object({
  region: RegionCodeSchema,
  link: z.string().nullable(),
  stream: z.array(WatchProviderSchema),
  free: z.array(WatchProviderSchema),
  rent: z.array(WatchProviderSchema),
  buy: z.array(WatchProviderSchema),
});
export type WatchAvailability = z.infer<typeof WatchAvailabilitySchema>;

export const TitleDetailSchema = TitleSummarySchema.extend({
  tagline: z.string().nullable(),
  runtimeMinutes: z.number().nullable(),
  seasonCount: z.number().nullable(),
  episodeCount: z.number().nullable(),
  genres: z.array(z.string()),
  status: z.string().nullable(),
  voteCount: z.number().nullable().optional(),
  trailerKey: z.string().nullable().optional(),
  recommendations: z.array(TitleSummarySchema).optional(),
  availability: WatchAvailabilitySchema,
});
export type TitleDetail = z.infer<typeof TitleDetailSchema>;

export const WatchlistItemSchema = z.object({
  id: z.number(),
  mediaType: MediaTypeSchema,
  title: z.string(),
  posterPath: z.string().nullable(),
  year: z.string().nullable(),
  watched: z.boolean(),
  addedAt: z.string(),
});
export type WatchlistItem = z.infer<typeof WatchlistItemSchema>;

export const SearchResponseSchema = z.object({
  query: z.string(),
  type: SearchFilterTypeSchema,
  region: RegionCodeSchema,
  source: z.enum(["tmdb", "demo"]),
  results: z.array(TitleSummarySchema),
});
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

export const TrendingResponseSchema = z.object({
  type: SearchFilterTypeSchema,
  window: TrendingWindowSchema,
  region: RegionCodeSchema,
  source: z.enum(["tmdb", "demo"]),
  results: z.array(TitleSummarySchema),
});
export type TrendingResponse = z.infer<typeof TrendingResponseSchema>;

export const TitleDetailResponseSchema = z.object({
  source: z.enum(["tmdb", "demo"]),
  title: TitleDetailSchema,
});
export type TitleDetailResponse = z.infer<typeof TitleDetailResponseSchema>;

export const HomeSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string(),
  accent: z.enum(["default", "services"]).optional(),
  items: z.array(TitleSummarySchema),
});
export type HomeSection = z.infer<typeof HomeSectionSchema>;

export const HomeFeedResponseSchema = z.object({
  type: SearchFilterTypeSchema,
  region: RegionCodeSchema,
  source: z.enum(["tmdb", "demo"]),
  featured: TitleSummarySchema.nullable(),
  featuredList: z.array(TitleSummarySchema).optional(),
  sections: z.array(HomeSectionSchema),
});
export type HomeFeedResponse = z.infer<typeof HomeFeedResponseSchema>;

export const AvailabilitySnippetSchema = z.object({
  stream: z.array(WatchProviderSchema),
  free: z.array(WatchProviderSchema),
  hasRentOrBuy: z.boolean(),
});
export type AvailabilitySnippet = z.infer<typeof AvailabilitySnippetSchema>;

export const BatchAvailabilityResponseSchema = z.object({
  region: RegionCodeSchema,
  source: z.enum(["tmdb", "demo"]),
  items: z.record(z.string(), AvailabilitySnippetSchema),
  failed: z.array(z.string()).optional(),
});
export type BatchAvailabilityResponse = z.infer<
  typeof BatchAvailabilityResponseSchema
>;

export function getTmdbImageUrl(
  path: string | null,
  size: "w185" | "w342" | "w500" | "w780" | "w1280" | "original" = "w342"
): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

/**
 * Returns a direct watch URL for a provider.
 * Uses an exact deep link when the upstream provider supplies one (Phase 2),
 * otherwise links directly to the platform's search page for that title,
 * falling back to the TMDB/JustWatch regional watch page.
 */
export function getProviderWatchUrl(
  provider: WatchProvider,
  title: string,
  fallbackLink: string | null
): string | null {
  if (provider.url) return provider.url;

  const q = encodeURIComponent(title);
  switch (provider.id) {
    case 8: // Netflix
      return `https://www.netflix.com/search?q=${q}`;
    case 1899: // Max
    case 384: // HBO Max
      return `https://play.max.com/search?q=${q}`;
    case 337: // Disney+
      return `https://www.disneyplus.com/search?q=${q}`;
    case 15: // Hulu
      return `https://www.hulu.com/search?q=${q}`;
    case 9: // Amazon Prime Video
    case 10: // Amazon Video
    case 119: // Amazon Prime Video (intl)
      return `https://www.amazon.com/s?k=${q}&i=instant-video`;
    case 350: // Apple TV+
    case 2: // Apple TV
      return `https://tv.apple.com/search?term=${q}`;
    case 386: // Peacock
    case 387: // Peacock Premium
      return `https://www.peacocktv.com/watch/search?q=${q}`;
    case 531: // Paramount+
      return `https://www.paramountplus.com/search/?q=${q}`;
    case 283: // Crunchyroll
      return `https://www.crunchyroll.com/search?q=${q}`;
    case 73: // Tubi
      return `https://tubitv.com/search/${q}`;
    case 3: // Google Play Movies
      return `https://play.google.com/store/search?q=${q}&c=movies`;
    case 192: // YouTube
      return `https://www.youtube.com/results?search_query=${q}`;
    case 7: // Fandango at Home / Vudu
      return `https://www.vudu.com/content/movies/search?searchString=${q}`;
    case 538: // Plex
      return `https://watch.plex.tv/search?q=${q}`;
    case 300: // Pluto TV
      return `https://pluto.tv/search/details/${q}`;
    default:
      return fallbackLink;
  }
}
