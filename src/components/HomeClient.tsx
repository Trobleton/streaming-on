"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Plus, Sparkles } from "lucide-react";
import {
  getTmdbImageUrl,
  POPULAR_SERVICES,
  type AvailabilitySnippet,
  type BatchAvailabilityResponse,
  type HomeFeedResponse,
  type HomeSection,
  type RegionCode,
  type SearchFilterType,
  type TitleSummary,
} from "@/shared/schemas";
import { FeaturedSpotlight } from "@/components/FeaturedSpotlight";
import { PosterRail } from "@/components/PosterRail";
import { useRegion, useServices } from "@/components/PreferencesProvider";
import { SearchBar } from "@/components/SearchBar";
import { ServicesDrawer } from "@/components/ServicesDrawer";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { trackEvent } from "@/lib/analytics";
import {
  CLIENT_CACHE_TTL,
  getClientCache,
  setClientCache,
} from "@/lib/client-cache";

interface HomeClientProps {
  initialFeatured: TitleSummary | null;
  initialFeaturedList: TitleSummary[];
  initialSections: HomeSection[];
  initialSource: "tmdb" | "demo";
  initialRegion: RegionCode;
}

export function HomeClient({
  initialFeatured,
  initialFeaturedList,
  initialSections,
  initialSource,
  initialRegion,
}: HomeClientProps) {
  const router = useRouter();
  const { hydrated, region } = useRegion();
  const { selectedServiceIds, toggleService } = useServices();

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);
  const [mediaFilter, setMediaFilter] = useState<SearchFilterType>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [featured, setFeatured] = useState<TitleSummary | null>(initialFeatured);
  const [featuredList, setFeaturedList] =
    useState<TitleSummary[]>(initialFeaturedList);
  const [sections, setSections] = useState<HomeSection[]>(initialSections);
  const [availabilityMap, setAvailabilityMap] = useState<
    Record<string, AvailabilitySnippet>
  >({});
  const [source, setSource] = useState<"tmdb" | "demo">(initialSource);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const providersKey = [...selectedServiceIds].sort((a, b) => a - b).join(",");
  const homeCacheKey = `home:${mediaFilter}:${region}:${providersKey}`;

  const navigateToSearch = useCallback(
    (q: string, type: SearchFilterType) => {
      const trimmed = q.trim();
      const params = new URLSearchParams();
      if (trimmed) params.set("q", trimmed);
      if (type !== "all") params.set("type", type);
      const qs = params.toString();
      router.push(qs ? `/search?${qs}` : "/search");
    },
    [router]
  );

  // Auto-navigate to /search?q=... once the user types 2+ characters
  useEffect(() => {
    if (debouncedQuery.trim().length >= 2) {
      navigateToSearch(debouncedQuery, mediaFilter);
    }
  }, [debouncedQuery, mediaFilter, navigateToSearch]);

  // Always refresh the default SSR cache entry so a redeploy with TMDB_API_KEY
  // immediately replaces any stale demo payload saved in sessionStorage
  useLayoutEffect(() => {
    const defaultKey = `home:all:${initialRegion}:`;
    if (initialSections.length > 0) {
      setClientCache<HomeFeedResponse>(
        defaultKey,
        {
          type: "all",
          region: initialRegion,
          source: initialSource,
          featured: initialFeatured,
          featuredList: initialFeaturedList,
          sections: initialSections,
        },
        CLIENT_CACHE_TTL.HOME
      );
    }
  }, [
    initialFeatured,
    initialFeaturedList,
    initialRegion,
    initialSections,
    initialSource,
  ]);

  // Synchronously hydrate from client cache BEFORE paint so navigating back never jumps
  useLayoutEffect(() => {
    if (!hydrated) return;
    const cached = getClientCache<HomeFeedResponse>(homeCacheKey);
    if (cached && !(cached.source === "demo" && initialSource === "tmdb")) {
      setFeatured(cached.featured);
      if (cached.featuredList) setFeaturedList(cached.featuredList);
      setSections(cached.sections);
      setSource(cached.source);
    }
  }, [homeCacheKey, hydrated, initialSource]);

  useEffect(() => {
    if (!hydrated) return;

    const cachedHome = getClientCache<HomeFeedResponse>(homeCacheKey);
    if (cachedHome && !(cachedHome.source === "demo" && initialSource === "tmdb")) {
      setFeatured(cachedHome.featured);
      if (cachedHome.featuredList) setFeaturedList(cachedHome.featuredList);
      setSections(cachedHome.sections);
      setSource(cachedHome.source);
      setError(null);
      return;
    }

    if (
      mediaFilter === "all" &&
      region === initialRegion &&
      providersKey === ""
    ) {
      return;
    }

    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          type: mediaFilter,
          region,
        });
        if (providersKey) {
          params.set("providers", providersKey);
        }
        const res = await fetch(`/api/v1/home?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Could not load discovery feed.");
        const data = (await res.json()) as HomeFeedResponse;
        setClientCache(homeCacheKey, data, CLIENT_CACHE_TTL.HOME);
        setFeatured(data.featured);
        setFeaturedList(data.featuredList ?? []);
        setSections(data.sections);
        setSource(data.source);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Could not reach the streaming catalog. Try again shortly.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    load();
    return () => controller.abort();
  }, [homeCacheKey, hydrated, mediaFilter, providersKey, region]);

  // Quietly batch-check regional availability for the top Trending rail so
  // unreleased/unavailable titles show a subtle "Not available" badge
  useEffect(() => {
    if (!hydrated || sections.length === 0) return;
    const trendingItems = sections.find((s) => s.id === "trending")?.items ?? [];
    if (trendingItems.length === 0) return;

    const cachedHits: Record<string, AvailabilitySnippet> = {};
    const missingKeys: string[] = [];

    for (const item of trendingItems.slice(0, 20)) {
      const key = `${item.mediaType}:${item.id}`;
      const cached = getClientCache<AvailabilitySnippet>(
        `avail:${region}:${key}`
      );
      if (cached) {
        cachedHits[key] = cached;
      } else {
        missingKeys.push(key);
      }
    }

    if (Object.keys(cachedHits).length > 0) {
      setAvailabilityMap((prev) => ({ ...prev, ...cachedHits }));
    }
    if (missingKeys.length === 0) return;

    const controller = new AbortController();

    async function enrichTrending() {
      try {
        const params = new URLSearchParams({
          items: missingKeys.join(","),
          region,
        });
        const res = await fetch(`/api/v1/availability?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as BatchAvailabilityResponse;
        const fetched: Record<string, AvailabilitySnippet> = {};
        for (const [k, snippet] of Object.entries(data.items)) {
          setClientCache(
            `avail:${region}:${k}`,
            snippet,
            CLIENT_CACHE_TTL.TITLE
          );
          fetched[k] = snippet;
        }
        if (!controller.signal.aborted) {
          setAvailabilityMap((prev) => ({ ...prev, ...fetched }));
        }
      } catch {
        // Ignore background enrichment errors
      }
    }

    enrichTrending();
    return () => controller.abort();
  }, [hydrated, region, sections]);

  const enrichedSections = useMemo(() => {
    if (Object.keys(availabilityMap).length === 0) return sections;
    return sections.map((section) => ({
      ...section,
      items: section.items.map((item) => {
        const key = `${item.mediaType}:${item.id}`;
        const avail = availabilityMap[key];
        if (!avail) return item;
        const providerIds = Array.from(
          new Set([
            ...(item.streamProviderIds ?? []),
            ...avail.stream.map((p) => p.id),
            ...avail.free.map((p) => p.id),
          ])
        );
        const hasAnyOffer =
          avail.stream.length > 0 ||
          avail.free.length > 0 ||
          avail.hasRentOrBuy;
        return { ...item, streamProviderIds: providerIds, hasAnyOffer };
      }),
    }));
  }, [availabilityMap, sections]);

  // Use server-verified watchable featuredList (falling back to trending backdrops if absent)
  const featuredTitles = useMemo(() => {
    if (featuredList.length > 0) return featuredList;
    const trendingSection = sections.find((s) => s.id === "trending");
    const candidates = [
      ...(featured ? [featured] : []),
      ...(trendingSection?.items ?? []),
    ];
    const seen = new Set<string>();
    const unique: TitleSummary[] = [];
    for (const item of candidates) {
      const key = `${item.mediaType}-${item.id}`;
      if (seen.has(key) || !item.backdropPath) continue;
      seen.add(key);
      unique.push(item);
      if (unique.length >= 5) break;
    }
    return unique.length > 0 ? unique : featured ? [featured] : [];
  }, [featured, featuredList, sections]);

  return (
    <div className="pb-12">
      {/* Seamless Full-Bleed Featured Hero */}
      <FeaturedSpotlight titles={featuredTitles} />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Frosted-Glass Search Bar below the Featured Banner */}
        <div className="mt-6">
          <SearchBar
            query={query}
            onQueryChange={setQuery}
            mediaFilter={mediaFilter}
            onMediaFilterChange={setMediaFilter}
            onSubmit={() => navigateToSearch(query, mediaFilter)}
            loading={loading}
          />
        </div>
        {/* Demo mode banner when TMDB_API_KEY is not configured yet */}
        {source === "demo" && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#151B24] px-4 py-3 text-xs text-[#94A3B8]">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
            <p>
              Running on the built-in sample catalog. Add{" "}
              <code className="rounded bg-[#0D1117] px-1.5 py-0.5 text-[#F1F5F9]">
                TMDB_API_KEY
              </code>{" "}
              in{" "}
              <code className="rounded bg-[#0D1117] px-1.5 py-0.5 text-[#F1F5F9]">
                .env.local
              </code>{" "}
              to switch automatically to live TMDB search and regional streaming
              availability.
            </p>
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* Discovery Home View */}
        <div className="mt-8 flex flex-col gap-10">
          {/* First Rail (Trending today) always stays anchored at the top with zero shift */}
          {enrichedSections[0] && <PosterRail section={enrichedSections[0]} />}

          {/* Services Onboarding Strip sits right below Trending today (same slot as "Streaming on your services") */}
          {hydrated && selectedServiceIds.length === 0 && (
            <SpotlightCard
              spotlightColor="rgba(52, 211, 153, 0.14)"
              className="rounded-2xl border border-white/[0.08] bg-[#131922] p-5"
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#F1F5F9]">
                    Personalize your feed with your subscriptions
                  </p>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    Tap the services you pay for to unlock a live &ldquo;Streaming
                    on your services&rdquo; row in {region}.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {POPULAR_SERVICES.slice(0, 6).map((service) => {
                    const logoUrl = getTmdbImageUrl(service.logoPath, "w185");
                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => {
                          toggleService(service.id);
                          trackEvent("services_saved", {
                            service_count: 1,
                            service_names: [service.shortName],
                            source: "onboarding",
                          });
                        }}
                        title={`Add ${service.name}`}
                        aria-label={`Add ${service.name}`}
                        className="group relative h-11 w-11 overflow-hidden rounded-xl border border-white/[0.12] bg-[#0B0F16] opacity-85 transition-all duration-150 hover:scale-105 hover:border-[#34D399]/70 hover:opacity-100 active:scale-95"
                      >
                        {logoUrl ? (
                          <Image
                            src={logoUrl}
                            alt={service.name}
                            fill
                            sizes="44px"
                            className="object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-xs font-bold text-[#F1F5F9]">
                            {service.shortName.slice(0, 2)}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.05] px-3.5 text-xs font-semibold text-[#E2E8F0] transition-colors hover:border-[#38BDF8]/50 hover:bg-white/[0.1] hover:text-[#F1F5F9]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    All services
                  </button>
                </div>
              </div>
            </SpotlightCard>
          )}

          {/* Remaining Curated Horizontal Poster Rails (including "Streaming on your services") */}
          {enrichedSections.slice(1).map((section) => (
            <PosterRail key={section.id} section={section} />
          ))}
        </div>
      </div>

      <ServicesDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}
