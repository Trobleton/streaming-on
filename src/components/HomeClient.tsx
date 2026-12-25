"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Sparkles } from "lucide-react";
import {
  POPULAR_SERVICES,
  type HomeFeedResponse,
  type HomeSection,
  type SearchFilterType,
  type TitleSummary,
} from "@/shared/schemas";
import { FeaturedSpotlight } from "@/components/FeaturedSpotlight";
import { PosterRail } from "@/components/PosterRail";
import { useRegion, useServices } from "@/components/PreferencesProvider";
import { SearchBar } from "@/components/SearchBar";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  CLIENT_CACHE_TTL,
  getClientCache,
  setClientCache,
} from "@/lib/client-cache";

interface HomeClientProps {
  initialFeatured: TitleSummary | null;
  initialSections: HomeSection[];
  initialSource: "tmdb" | "demo";
}

export function HomeClient({
  initialFeatured,
  initialSections,
  initialSource,
}: HomeClientProps) {
  const router = useRouter();
  const { hydrated, region } = useRegion();
  const { selectedServiceIds, toggleService } = useServices();

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);
  const [mediaFilter, setMediaFilter] = useState<SearchFilterType>("all");

  const [featured, setFeatured] = useState<TitleSummary | null>(initialFeatured);
  const [sections, setSections] = useState<HomeSection[]>(initialSections);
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
    const defaultKey = "home:all:US:";
    if (initialSections.length > 0) {
      setClientCache<HomeFeedResponse>(
        defaultKey,
        {
          type: "all",
          region: "US",
          source: initialSource,
          featured: initialFeatured,
          sections: initialSections,
        },
        CLIENT_CACHE_TTL.HOME
      );
    }
  }, [initialFeatured, initialSections, initialSource]);

  // Synchronously hydrate from client cache BEFORE paint so navigating back never jumps
  useLayoutEffect(() => {
    if (!hydrated) return;
    const cached = getClientCache<HomeFeedResponse>(homeCacheKey);
    if (cached && !(cached.source === "demo" && initialSource === "tmdb")) {
      setFeatured(cached.featured);
      setSections(cached.sections);
      setSource(cached.source);
    }
  }, [homeCacheKey, hydrated, initialSource]);

  useEffect(() => {
    if (!hydrated) return;

    const cachedHome = getClientCache<HomeFeedResponse>(homeCacheKey);
    if (cachedHome && !(cachedHome.source === "demo" && initialSource === "tmdb")) {
      setFeatured(cachedHome.featured);
      setSections(cachedHome.sections);
      setSource(cachedHome.source);
      setError(null);
      return;
    }

    if (mediaFilter === "all" && region === "US" && providersKey === "") {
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

  // Build up to 5 featured titles with widescreen backdrops for the rotating hero
  const featuredTitles = useMemo(() => {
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
  }, [featured, sections]);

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
        <div className="mt-6 flex flex-col gap-10">
          {/* Tactile SpotlightCard Services Onboarding Strip */}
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
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SERVICES.slice(0, 7).map((service) => {
                    const active = selectedServiceIds.includes(service.id);
                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => toggleService(service.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                          active
                            ? "border-[#34D399]/60 bg-[#34D399]/15 text-[#F1F5F9]"
                            : "border-white/[0.08] bg-[#0B0F16]/85 text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-[#F1F5F9]"
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: service.accentColor }}
                        />
                        {service.shortName}
                        {active && <Check className="h-3 w-3 text-[#34D399]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </SpotlightCard>
          )}

          {/* Curated Horizontal Poster Rails */}
          <div className="flex flex-col gap-10">
            {sections.map((section) => (
              <PosterRail key={section.id} section={section} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
