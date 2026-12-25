"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Clock,
  Eye,
  Film,
  Play,
  Star,
  Tv,
} from "lucide-react";
import {
  getTmdbImageUrl,
  SUPPORTED_REGIONS,
  type TitleDetail,
  type TitleDetailResponse,
} from "@/shared/schemas";
import { PosterRail } from "@/components/PosterRail";
import {
  useRegion,
  useServices,
  useWatchlist,
} from "@/components/PreferencesProvider";
import { TrailerModal } from "@/components/TrailerModal";
import {
  playFlipMorph,
  TransitionLink,
  useViewTransition,
} from "@/components/ViewTransitionProvider";
import { WhereToWatchSection } from "@/components/WhereToWatchSection";
import {
  CLIENT_CACHE_TTL,
  getClientCache,
  setClientCache,
} from "@/lib/client-cache";

interface TitleDetailClientProps {
  initialTitle: TitleDetail;
  initialSource: "tmdb" | "demo";
}

export function TitleDetailClient({
  initialTitle,
}: TitleDetailClientProps) {
  const { hydrated, region } = useRegion();
  const { selectedServiceIds } = useServices();
  const { isInWatchlist, isWatched, toggleWatchlist, toggleWatched } =
    useWatchlist();
  const { consumeMorph, lastReturnUrl } = useViewTransition();
  const posterRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState<TitleDetail>(initialTitle);
  const [regionError, setRegionError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [trailerOpen, setTrailerOpen] = useState(false);

  // Play forward FLIP morph if the detail page mounted directly (e.g. prefetched hit)
  useLayoutEffect(() => {
    const posterKey = `${initialTitle.mediaType}-${initialTitle.id}`;
    const fromRect = consumeMorph("to-detail", posterKey);
    if (fromRect && posterRef.current) {
      playFlipMorph(posterRef.current, fromRect);
    }
  }, [consumeMorph, initialTitle.id, initialTitle.mediaType]);

  // Sync availability whenever the user switches regions in the header (with client cache)
  useEffect(() => {
    setRegionError(false);
    if (!hydrated || region === title.availability.region) return;
    if (region === initialTitle.availability.region) {
      setTitle(initialTitle);
      return;
    }
    const cacheKey = `title:${initialTitle.mediaType}:${initialTitle.id}:${region}`;
    const cached = getClientCache<TitleDetail>(cacheKey);
    if (cached) {
      setTitle(cached);
      return;
    }

    const controller = new AbortController();

    async function refreshForRegion() {
      try {
        const res = await fetch(
          `/api/v1/titles/${initialTitle.mediaType}/${initialTitle.id}?region=${region}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("Could not load offers.");
        const data = (await res.json()) as TitleDetailResponse;
        if (controller.signal.aborted) return;
        if (data.title.availability.region !== region) throw new Error("Unexpected region.");
        setClientCache(cacheKey, data.title, CLIENT_CACHE_TTL.TITLE);
        setTitle(data.title);
      } catch {
        if (!controller.signal.aborted) setRegionError(true);
      }
    }

    refreshForRegion();
    return () => controller.abort();
  }, [hydrated, initialTitle, region, title.availability.region, attempt]);

  const saved = hydrated && isInWatchlist(title.id, title.mediaType);
  const watched = hydrated && isWatched(title.id, title.mediaType);

  const posterUrl = getTmdbImageUrl(title.posterPath, "w500");
  const backdropUrl = getTmdbImageUrl(title.backdropPath, "w1280");

  const regionLabel =
    SUPPORTED_REGIONS.find((r) => r.code === region)?.label ?? region;

  return (
    <div>
      {/* Subtle backdrop header */}
      <div className="relative overflow-hidden border-b border-[#253041]">
        {backdropUrl && (
          <div className="pointer-events-none absolute inset-0">
            <Image
              src={backdropUrl}
              alt=""
              fill
              priority
              className="object-cover opacity-20"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1117] via-[#0D1117]/80 to-[#0D1117]/40" />
          </div>
        )}

        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
          <TransitionLink
            href={lastReturnUrl}
            morphBack
            sourceRef={posterRef}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
          >
            <ArrowLeft className="h-4 w-4" />
            {lastReturnUrl.startsWith("/search")
              ? "Back to search results"
              : lastReturnUrl.startsWith("/watchlist")
                ? "Back to watchlist"
                : "Back to Discover"}
          </TransitionLink>

          <div className="mt-5 grid grid-cols-[112px_1fr] items-start gap-x-4 gap-y-4 sm:grid-cols-[144px_1fr] sm:gap-x-6 md:mt-6 md:grid-cols-[240px_1fr] md:gap-x-8 md:gap-y-0">
            {/* Poster: spans 2 rows on desktop, compact beside title on mobile */}
            <div
              ref={posterRef}
              className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-[#253041] bg-[#151B24] shadow-2xl md:row-span-2"
            >
              {posterUrl ? (
                <Image
                  src={posterUrl}
                  alt={title.title}
                  fill
                  priority
                  sizes="(max-width: 640px) 112px, (max-width: 768px) 144px, 240px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#94A3B8]">
                  {title.mediaType === "movie" ? (
                    <Film className="h-8 w-8 opacity-50" />
                  ) : (
                    <Tv className="h-8 w-8 opacity-50" />
                  )}
                </div>
              )}
            </div>

            {/* Single Header Block (metadata + H1 + tagline) */}
            <div className="animate-content-fade flex min-w-0 flex-col justify-center self-center md:self-end">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#94A3B8]">
                <span className="rounded-md border border-[#253041] bg-[#151B24] px-2 py-0.5 text-[#F1F5F9]">
                  {title.mediaType === "movie" ? "Movie" : "TV Series"}
                </span>
                {title.year && <span>{title.year}</span>}
                {title.runtimeMinutes && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {title.runtimeMinutes} min
                  </span>
                )}
                {title.seasonCount && (
                  <span>
                    {title.seasonCount}{" "}
                    {title.seasonCount === 1 ? "season" : "seasons"}
                  </span>
                )}
                {title.rating !== null && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#F1F5F9]">
                    <Star className="h-3.5 w-3.5 fill-[#FBBF24] text-[#FBBF24]" />
                    {title.rating.toFixed(1)}
                  </span>
                )}
              </div>

              <h1 className="mt-2.5 text-2xl font-bold leading-tight tracking-tight text-[#F1F5F9] sm:text-3xl md:mt-3 md:text-4xl">
                {title.title}
              </h1>

              {title.tagline && (
                <p className="mt-1.5 text-xs italic text-[#94A3B8] sm:text-sm md:mt-2">
                  {title.tagline}
                </p>
              )}
            </div>

            {/* Genres + Overview + Actions: full-width on mobile, Column 2 on desktop */}
            <div className="animate-content-fade col-span-2 flex flex-col md:col-span-1 md:col-start-2">
              {title.genres.length > 0 && (
                <div className="flex flex-wrap gap-1.5 md:mt-4 md:gap-2">
                  {title.genres.map((genre) => (
                    <span
                      key={genre}
                      className="rounded-full border border-[#253041] bg-[#151B24] px-2.5 py-0.5 text-xs text-[#94A3B8] md:px-3 md:py-1"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              )}

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#F1F5F9]/90 sm:text-base md:mt-5">
                {title.overview || "No synopsis available."}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5 md:mt-6 md:gap-3">
                {title.trailerKey && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#0B0F16] transition-colors hover:bg-[#7DD3FC]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Watch trailer
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    toggleWatchlist({
                      id: title.id,
                      mediaType: title.mediaType,
                      title: title.title,
                      posterPath: title.posterPath,
                      year: title.year,
                    })
                  }
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    saved
                      ? "bg-[#38BDF8] text-[#0D1117] hover:bg-[#38BDF8]/90"
                      : "border border-[#253041] bg-[#151B24] text-[#F1F5F9] hover:border-[#38BDF8]"
                  }`}
                >
                  {saved ? (
                    <>
                      <Check className="h-4 w-4 stroke-[2.5]" />
                      In watchlist
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-4 w-4" />
                      Add to watchlist
                    </>
                  )}
                </button>

                {saved && (
                  <button
                    type="button"
                    onClick={() => toggleWatched(title.id, title.mediaType)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                      watched
                        ? "border-[#34D399]/60 bg-[#34D399]/12 text-[#34D399]"
                        : "border-[#253041] bg-[#151B24] text-[#94A3B8] hover:text-[#F1F5F9]"
                    }`}
                  >
                    <Eye className="h-4 w-4" />
                    {watched ? "Watched" : "Mark watched"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Where to Watch section */}
      <div className="animate-content-fade" style={{ animationDelay: "70ms" }}>
        {title.availability.region === region ? (
          <WhereToWatchSection
            titleId={title.id}
            mediaType={title.mediaType}
            titleName={title.title}
            titleYear={title.year}
            regionLabel={regionLabel}
            availability={title.availability}
            selectedServiceIds={hydrated ? selectedServiceIds : []}
          />
        ) : (
          <p role="status" className="mx-auto max-w-6xl px-4 py-10 text-sm text-[#CBD5E1] sm:px-6">
            {regionError ? (
              <>
                Could not check availability in {regionLabel}.{" "}
                <button
                  type="button"
                  className="text-[#38BDF8] underline"
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  Try again
                </button>
              </>
            ) : (
              <>Checking availability in {regionLabel}...</>
            )}
          </p>
        )}
      </div>

      {/* More Like This recommendations rail */}
      {title.recommendations && title.recommendations.length > 0 && (
        <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
          <PosterRail
            section={{
              id: `rec-${title.mediaType}-${title.id}`,
              title: "More like this",
              subtitle: `Similar ${
                title.mediaType === "movie" ? "movies" : "TV shows"
              } you might enjoy`,
              items: title.recommendations,
            }}
          />
        </div>
      )}

      {trailerOpen && title.trailerKey && (
        <TrailerModal
          trailerKey={title.trailerKey}
          title={title.title}
          onClose={() => setTrailerOpen(false)}
        />
      )}
    </div>
  );
}
