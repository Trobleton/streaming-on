"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search as SearchIcon } from "lucide-react";
import type {
  RegionCode,
  SearchFilterType,
  SearchResponse,
  TitleSummary,
} from "@/shared/schemas";
import { useRegion } from "@/components/PreferencesProvider";
import { SearchBar } from "@/components/SearchBar";
import { TitleCard } from "@/components/TitleCard";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  CLIENT_CACHE_TTL,
  getClientCache,
  setClientCache,
} from "@/lib/client-cache";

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

  const [query, setQuery] = useState(initialQuery);
  const [mediaFilter, setMediaFilter] = useState<SearchFilterType>(initialType);
  const debouncedQuery = useDebouncedValue(query, 300);

  const [results, setResults] = useState<TitleSummary[]>(initialResults);
  const [loading, setLoading] = useState(false);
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
            <div className="mb-5 flex items-center justify-between">
              <h1 className="text-lg font-semibold text-[#F1F5F9]">
                Results for &ldquo;{trimmed}&rdquo;
              </h1>
              {!loading && (
                <span className="text-xs text-[#94A3B8]">
                  {results.length}{" "}
                  {results.length === 1 ? "title" : "titles"}
                </span>
              )}
            </div>

            {results.length === 0 && !loading ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#151B24] p-10 text-center">
                <p className="text-base font-medium text-[#F1F5F9]">
                  No matching titles found.
                </p>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Check the spelling or switch the filter back to All.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {results.map((item) => (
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
