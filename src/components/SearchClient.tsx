"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { ArrowLeft, Loader2, Search as SearchIcon } from "lucide-react";
import type {
  AvailabilitySnippet,
  BatchAvailabilityResponse,
  RegionCode,
  SearchFilterType,
  SearchResponse,
  TitleSummary,
} from "@/shared/schemas";
import { useRegion, useServices } from "@/components/PreferencesProvider";
import { SearchBar } from "@/components/SearchBar";
import { TitleCard } from "@/components/TitleCard";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  CLIENT_CACHE_TTL,
  getClientCache,
  setClientCache,
} from "@/lib/client-cache";

/** Module-level so returning to the same search does not count it again */
let lastTrackedSearch = "";

function trackSearch(
  query: string,
  mediaFilter: SearchFilterType,
  region: RegionCode,
  resultCount: number
) {
  const key = `${mediaFilter}:${query.toLowerCase()}`;
  if (key === lastTrackedSearch) return;
  lastTrackedSearch = key;
  // The query text is user input, so only its length is sent
  posthog.capture("search_performed", {
    query_length: query.length,
    media_filter: mediaFilter,
    region,
    result_count: resultCount,
  });
}

interface SearchClientProps {
  initialQuery: string;
  initialType: SearchFilterType;
  initialResults: TitleSummary[];
  initialSource: "tmdb" | "demo";
  initialRegion: RegionCode;
}

export function SearchClient({
  initialQuery,
  initialType,
  initialResults,
  initialSource,
  initialRegion,
}: SearchClientProps) {
  const router = useRouter();
  const { hydrated, region } = useRegion();
  const { selectedServiceIds } = useServices();

  const [query, setQuery] = useState(initialQuery);
  const [mediaFilter, setMediaFilter] = useState<SearchFilterType>(initialType);
  const [onlyMyServices, setOnlyMyServices] = useState(false);
  const debouncedQuery = useDebouncedValue(query, 300);

  const [results, setResults] = useState<TitleSummary[]>(initialResults);
  const [availabilityMap, setAvailabilityMap] = useState<
    Record<string, AvailabilitySnippet>
  >({});
  const [loading, setLoading] = useState(false);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Seed initial SSR results into client cache
  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (trimmed.length >= 2) {
      const key = `search:${initialType}:${initialRegion}:${trimmed.toLowerCase()}`;
      setClientCache<SearchResponse>(
        key,
        {
          query: trimmed,
          type: initialType,
          region: initialRegion,
          source: initialSource,
          results: initialResults,
        },
        CLIENT_CACHE_TTL.SEARCH
      );
    }
  }, [initialQuery, initialRegion, initialResults, initialSource, initialType]);

  // Keep URL parameters in sync with query and type
  useEffect(() => {
    const params = new URLSearchParams();
    const trimmed = debouncedQuery.trim();
    if (trimmed) params.set("q", trimmed);
    if (mediaFilter !== "all") params.set("type", mediaFilter);
    const qs = params.toString();
    router.replace(qs ? `/search?${qs}` : "/search", { scroll: false });
  }, [debouncedQuery, mediaFilter, router]);

  // Fetch or hydrate cached search results
  useEffect(() => {
    if (!hydrated) return;
    const trimmed = debouncedQuery.trim();

    if (trimmed.length < 2) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = `search:${mediaFilter}:${region}:${trimmed.toLowerCase()}`;
    const cached = getClientCache<SearchResponse>(cacheKey);
    if (cached) {
      trackSearch(trimmed, mediaFilter, region, cached.results.length);
      setResults(cached.results);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function runSearch() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          q: trimmed,
          type: mediaFilter,
          region,
        });
        const res = await fetch(`/api/v1/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Could not complete search.");
        const data = (await res.json()) as SearchResponse;
        setClientCache(cacheKey, data, CLIENT_CACHE_TTL.SEARCH);
        trackSearch(trimmed, mediaFilter, region, data.results.length);
        setResults(data.results);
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

    runSearch();
    return () => controller.abort();
  }, [debouncedQuery, hydrated, mediaFilter, region]);

  // Batch-enrich search results with regional availability so cards can show
  // both "On your services" and "Not available" badges
  useEffect(() => {
    if (!hydrated || results.length === 0) {
      return;
    }

    const nextMap: Record<string, AvailabilitySnippet> = {};
    const missingKeys: string[] = [];

    for (const item of results) {
      const key = `${item.mediaType}:${item.id}`;
      const cached = getClientCache<AvailabilitySnippet>(
        `avail:${region}:${key}`
      );
      if (cached) {
        nextMap[key] = cached;
      } else {
        missingKeys.push(key);
      }
    }

    setAvailabilityMap((prev) => ({ ...prev, ...nextMap }));

    if (missingKeys.length === 0) return;

    const controller = new AbortController();

    async function fetchAvailability() {
      setLoadingAvailability(true);
      try {
        const params = new URLSearchParams({
          items: missingKeys.slice(0, 24).join(","),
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
        // Keep partial cached data on abort/error
      } finally {
        if (!controller.signal.aborted) {
          setLoadingAvailability(false);
        }
      }
    }

    fetchAvailability();
    return () => controller.abort();
  }, [hydrated, region, results]);

  // Attach enriched streamProviderIds & hasAnyOffer so TitleCard shows status badges
  const enrichedResults = useMemo(() => {
    return results.map((item) => {
      const key = `${item.mediaType}:${item.id}`;
      const avail = availabilityMap[key];
      if (!avail) return item;
      const providerIds = Array.from(
        new Set([
          ...avail.stream.map((p) => p.id),
          ...avail.free.map((p) => p.id),
        ])
      );
      const hasAnyOffer =
        avail.stream.length > 0 ||
        avail.free.length > 0 ||
        avail.hasRentOrBuy;
      return { ...item, streamProviderIds: providerIds, hasAnyOffer };
    });
  }, [availabilityMap, results]);

  const visibleResults = useMemo(() => {
    if (!onlyMyServices || selectedServiceIds.length === 0) {
      return enrichedResults;
    }
    return enrichedResults.filter((item) =>
      item.streamProviderIds?.some((id) => selectedServiceIds.includes(id))
    );
  }, [enrichedResults, onlyMyServices, selectedServiceIds]);

  const trimmed = debouncedQuery.trim();

  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 sm:pt-6">
      <div className="mb-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Discover
        </Link>
      </div>

      <SearchBar
        query={query}
        onQueryChange={setQuery}
        mediaFilter={mediaFilter}
        onMediaFilterChange={setMediaFilter}
        loading={loading}
        autoFocusEnd
        active={trimmed.length >= 2}
      />

      {error && (
        <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-200">
          {error}
        </div>
      )}

      <section className="mt-8">
        {trimmed.length < 2 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#151B24] p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.08] bg-[#0D1117] text-[#38BDF8]">
              <SearchIcon className="h-5 w-5" />
            </div>
            <h1 className="mt-4 text-lg font-semibold text-[#F1F5F9]">
              Search movies and TV shows
            </h1>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#94A3B8]">
              Type at least two characters above to see where anything is
              streaming, free to watch, or available to rent and buy in {region}.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-semibold text-[#F1F5F9]">
                  Results for &ldquo;{trimmed}&rdquo;
                </h1>
                {!loading && (
                  <span className="text-xs text-[#94A3B8]">
                    {visibleResults.length}{" "}
                    {visibleResults.length === 1 ? "title" : "titles"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {loadingAvailability && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#34D399]" />
                    Checking your services
                  </span>
                )}
                {hydrated && selectedServiceIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      posthog.capture("my_services_filter_toggled", {
                        enabled: !onlyMyServices,
                        surface: "search",
                      });
                      setOnlyMyServices((prev) => !prev);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      onlyMyServices
                        ? "border-[#34D399]/60 bg-[#34D399]/15 text-[#34D399]"
                        : "border-[#253041] bg-[#151B24] text-[#94A3B8] hover:text-[#F1F5F9]"
                    }`}
                  >
                    Ready on my services
                  </button>
                )}
              </div>
            </div>

            {visibleResults.length === 0 && !loading && !loadingAvailability ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#151B24] p-10 text-center">
                <p className="text-base font-medium text-[#F1F5F9]">
                  {onlyMyServices
                    ? "None of these results are on your selected services."
                    : "No matching titles found."}
                </p>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  {onlyMyServices
                    ? `Turn off "Ready on my services" to see all options in ${region}.`
                    : "Check the spelling or switch the filter back to All."}
                </p>
                {onlyMyServices && (
                  <button
                    type="button"
                    onClick={() => {
                      posthog.capture("my_services_filter_toggled", {
                        enabled: false,
                        surface: "search",
                      });
                      setOnlyMyServices(false);
                    }}
                    className="mt-4 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F16]"
                  >
                    Show all results
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {visibleResults.map((item) => (
                  <TitleCard
                    key={`${item.mediaType}-${item.id}`}
                    title={item}
                    transitionScope="search"
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
