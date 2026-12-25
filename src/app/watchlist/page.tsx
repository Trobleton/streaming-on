"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import posthog from "posthog-js";
import { Bookmark, Check, Eye, Film, Loader2, Trash2, Tv } from "lucide-react";
import {
  getTmdbImageUrl,
  type AvailabilitySnippet,
  type BatchAvailabilityResponse,
} from "@/shared/schemas";
import { getTitlePath } from "@/shared/seo";
import {
  useRegion,
  useServices,
  useWatchlist,
} from "@/components/PreferencesProvider";
import { TransitionLink } from "@/components/ViewTransitionProvider";
import {
  CLIENT_CACHE_TTL,
  getClientCache,
  setClientCache,
} from "@/lib/client-cache";

export default function WatchlistPage() {
  const { hydrated, watchlist, toggleWatched, removeFromWatchlist } =
    useWatchlist();
  const { region } = useRegion();
  const { selectedServiceIds } = useServices();

  const [tab, setTab] = useState<"unwatched" | "watched">("unwatched");
  const [onlyMyServices, setOnlyMyServices] = useState(false);
  const [availabilityMap, setAvailabilityMap] = useState<
    Record<string, AvailabilitySnippet>
  >({});
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const watchlistKeys = useMemo(
    () => watchlist.map((item) => `${item.mediaType}:${item.id}`),
    [watchlist]
  );

  // Batch-load regional streaming availability for saved titles (with per-item client cache)
  useEffect(() => {
    if (!hydrated || watchlistKeys.length === 0) {
      setAvailabilityMap({});
      return;
    }

    const nextMap: Record<string, AvailabilitySnippet> = {};
    const missingKeys: string[] = [];

    for (const key of watchlistKeys) {
      const cached = getClientCache<AvailabilitySnippet>(
        `avail:${region}:${key}`
      );
      if (cached) {
        nextMap[key] = cached;
      } else {
        missingKeys.push(key);
      }
    }

    setAvailabilityMap(nextMap);

    if (missingKeys.length === 0) return;

    const controller = new AbortController();

    async function fetchMissing() {
      setLoadingAvailability(true);
      try {
        const chunks: string[][] = [];
        for (let i = 0; i < missingKeys.length; i += 24) {
          chunks.push(missingKeys.slice(i, i + 24));
        }

        const fetched: Record<string, AvailabilitySnippet> = {};
        await Promise.all(
          chunks.map(async (chunk) => {
            const params = new URLSearchParams({
              items: chunk.join(","),
              region,
            });
            const res = await fetch(
              `/api/v1/availability?${params.toString()}`,
              { signal: controller.signal }
            );
            if (!res.ok) return;
            const data = (await res.json()) as BatchAvailabilityResponse;
            for (const [k, snippet] of Object.entries(data.items)) {
              setClientCache(
                `avail:${region}:${k}`,
                snippet,
                CLIENT_CACHE_TTL.TITLE
              );
              fetched[k] = snippet;
            }
          })
        );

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

    fetchMissing();
    return () => controller.abort();
  }, [hydrated, region, watchlistKeys]);

  const unwatched = watchlist.filter((item) => !item.watched);
  const watched = watchlist.filter((item) => item.watched);
  const tabItems = tab === "unwatched" ? unwatched : watched;

  const isOnUserServices = (key: string) => {
    const avail = availabilityMap[key];
    if (!avail || selectedServiceIds.length === 0) return false;
    return [...avail.stream, ...avail.free].some((p) =>
      selectedServiceIds.includes(p.id)
    );
  };

  const activeItems = useMemo(() => {
    if (!onlyMyServices || selectedServiceIds.length === 0) {
      return tabItems;
    }
    return tabItems.filter((item) =>
      isOnUserServices(`${item.mediaType}:${item.id}`)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availabilityMap, onlyMyServices, selectedServiceIds, tabItems]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#253041] pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-3xl">
              Watchlist
            </h1>
            {loadingAvailability && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38BDF8]" />
                Checking {region} availability
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Stored locally in this browser with live {region} streaming
            availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hydrated && selectedServiceIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                posthog.capture("my_services_filter_toggled", {
                  enabled: !onlyMyServices,
                  surface: "watchlist",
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

          <div
            role="tablist"
            aria-label="Filter watchlist"
            className="inline-flex rounded-lg border border-[#253041] bg-[#151B24] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "unwatched"}
              onClick={() => setTab("unwatched")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === "unwatched"
                  ? "bg-[#38BDF8] text-[#0D1117]"
                  : "text-[#94A3B8] hover:text-[#F1F5F9]"
              }`}
            >
              Unwatched ({hydrated ? unwatched.length : 0})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "watched"}
              onClick={() => setTab("watched")}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === "watched"
                  ? "bg-[#38BDF8] text-[#0D1117]"
                  : "text-[#94A3B8] hover:text-[#F1F5F9]"
              }`}
            >
              Watched ({hydrated ? watched.length : 0})
            </button>
          </div>
        </div>
      </div>

      {!hydrated ? (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-xl border border-[#253041] bg-[#151B24]"
            />
          ))}
        </div>
      ) : activeItems.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#253041] bg-[#151B24] p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#253041] bg-[#0D1117] text-[#38BDF8]">
            <Bookmark className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[#F1F5F9]">
            {onlyMyServices
              ? "None of these are on your selected services right now"
              : tab === "unwatched"
                ? "Your watchlist is empty"
                : "Nothing marked as watched yet"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#94A3B8]">
            {onlyMyServices
              ? `Try turning off "Ready on my services" or adding more subscriptions in My services.`
              : tab === "unwatched"
                ? "Save movies and shows from search or trending to track where to watch them."
                : "Mark titles watched from your list or any title page to keep your queue tidy."}
          </p>
          {onlyMyServices ? (
            <button
              type="button"
              onClick={() => {
                posthog.capture("my_services_filter_toggled", {
                  enabled: false,
                  surface: "watchlist",
                });
                setOnlyMyServices(false);
              }}
              className="mt-6 inline-flex items-center rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0D1117] transition-opacity hover:opacity-90"
            >
              Show all saved titles
            </button>
          ) : (
            <Link
              href="/"
              className="mt-6 inline-flex items-center rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0D1117] transition-opacity hover:opacity-90"
            >
              Browse trending titles
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeItems.map((item) => {
            const posterUrl = getTmdbImageUrl(item.posterPath, "w185");
            const href = getTitlePath(item.mediaType, item.id, item.title);
            const key = `${item.mediaType}:${item.id}`;
            const posterKey = `${item.mediaType}-${item.id}`;
            const instanceId = `watchlist:${posterKey}`;
            const preview = {
              title: item.title,
              mediaType: item.mediaType,
              posterPath: item.posterPath,
              year: item.year,
            };

            const avail = availabilityMap[key];
            const streamAndFree = avail
              ? [
                  ...avail.free,
                  ...avail.stream.filter(
                    (s) => !avail.free.some((f) => f.id === s.id)
                  ),
                ]
              : [];

            // Sort user's own services to the front of the mini icon row
            const sortedProviders = [...streamAndFree].sort((a, b) => {
              const aMine = selectedServiceIds.includes(a.id) ? 0 : 1;
              const bMine = selectedServiceIds.includes(b.id) ? 0 : 1;
              return aMine - bMine;
            });

            const matchedMine =
              selectedServiceIds.length > 0 &&
              sortedProviders.some((p) => selectedServiceIds.includes(p.id));

            return (
              <div
                key={key}
                className={`flex gap-4 rounded-xl border p-3 transition-colors ${
                  matchedMine
                    ? "border-[#34D399]/35 bg-[#151B24]"
                    : "border-[#253041] bg-[#151B24]"
                }`}
              >
                <TransitionLink
                  href={href}
                  posterKey={posterKey}
                  instanceId={instanceId}
                  preview={preview}
                  className="relative h-32 w-22 shrink-0 overflow-hidden rounded-lg border border-[#253041] bg-[#0D1117]"
                >
                  {posterUrl ? (
                    <Image
                      src={posterUrl}
                      alt={item.title}
                      fill
                      sizes="88px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#94A3B8]">
                      {item.mediaType === "movie" ? (
                        <Film className="h-5 w-5 opacity-50" />
                      ) : (
                        <Tv className="h-5 w-5 opacity-50" />
                      )}
                    </div>
                  )}
                </TransitionLink>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <TransitionLink
                      href={href}
                      posterKey={posterKey}
                      instanceId={instanceId}
                      preview={preview}
                      className="line-clamp-1 text-sm font-semibold text-[#F1F5F9] hover:text-[#38BDF8]"
                    >
                      {item.title}
                    </TransitionLink>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">
                      {item.mediaType === "movie" ? "Movie" : "TV"}
                      {item.year ? ` · ${item.year}` : ""}
                    </p>

                    {/* Compact regional streaming availability row */}
                    <div className="mt-2.5 flex min-h-[24px] flex-wrap items-center gap-1.5">
                      {!avail ? (
                        <span className="h-5 w-24 animate-pulse rounded bg-[#1C2432]" />
                      ) : sortedProviders.length > 0 ? (
                        <>
                          {sortedProviders.slice(0, 4).map((p) => {
                            const logo = getTmdbImageUrl(p.logoPath, "w185");
                            const isMine = selectedServiceIds.includes(p.id);
                            return (
                              <span
                                key={p.id}
                                title={
                                  isMine
                                    ? `${p.name} (On your services)`
                                    : p.name
                                }
                                className={`relative h-6 w-6 overflow-hidden rounded-md bg-[#0D1117] ${
                                  isMine
                                    ? "ring-2 ring-[#34D399]"
                                    : "ring-1 ring-white/[0.12]"
                                }`}
                              >
                                {logo ? (
                                  <Image
                                    src={logo}
                                    alt={p.name}
                                    width={24}
                                    height={24}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[#F1F5F9]">
                                    {p.name.slice(0, 1)}
                                  </span>
                                )}
                              </span>
                            );
                          })}
                          {sortedProviders.length > 4 && (
                            <span className="text-[11px] font-medium text-[#94A3B8]">
                              +{sortedProviders.length - 4}
                            </span>
                          )}
                          {matchedMine && (
                            <span className="rounded bg-[#34D399]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#34D399]">
                              Yours
                            </span>
                          )}
                        </>
                      ) : avail.hasRentOrBuy ? (
                        <span className="rounded bg-[#FBBF24]/12 px-1.5 py-0.5 text-[11px] font-medium text-[#FBBF24]">
                          Rent / Buy only
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]">
                          Not streaming in {region}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleWatched(item.id, item.mediaType)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        item.watched
                          ? "border-[#34D399]/50 bg-[#34D399]/12 text-[#34D399]"
                          : "border-[#253041] bg-[#0D1117] text-[#F1F5F9] hover:border-[#38BDF8]"
                      }`}
                    >
                      {item.watched ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Watched
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Mark watched
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        removeFromWatchlist(item.id, item.mediaType)
                      }
                      aria-label={`Remove ${item.title} from watchlist`}
                      className="inline-flex items-center justify-center rounded-md border border-[#253041] bg-[#0D1117] p-1.5 text-[#94A3B8] transition-colors hover:border-red-500/40 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
