"use client";

import { useLayoutEffect, useRef } from "react";
import Image from "next/image";
import { ArrowLeft, Film, Star, Tv } from "lucide-react";
import { getTmdbImageUrl } from "@/shared/schemas";
import {
  playFlipMorph,
  TransitionLink,
  useViewTransition,
} from "@/components/ViewTransitionProvider";

export function TitleDetailSkeleton() {
  const { transitionPreview, lastPosterKey, lastReturnUrl, consumeMorph } =
    useViewTransition();
  const posterRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!lastPosterKey) return;
    const fromRect = consumeMorph("to-detail", lastPosterKey);
    if (fromRect && posterRef.current) {
      playFlipMorph(posterRef.current, fromRect);
    }
  }, [consumeMorph, lastPosterKey]);

  const posterUrl = transitionPreview
    ? getTmdbImageUrl(transitionPreview.posterPath, "w500")
    : null;
  const backdropUrl = transitionPreview?.backdropPath
    ? getTmdbImageUrl(transitionPreview.backdropPath, "w1280")
    : null;

  return (
    <div>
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

          <div className="mt-5 grid gap-6 md:mt-6 md:grid-cols-[240px_1fr] md:gap-8">
            {/* Poster + mobile header */}
            <div className="flex items-start gap-4 md:block">
              <div
                ref={posterRef}
                className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-xl border border-[#253041] bg-[#151B24] shadow-2xl sm:w-36 md:w-full"
              >
                {posterUrl ? (
                  <Image
                    src={posterUrl}
                    alt={transitionPreview?.title ?? ""}
                    fill
                    priority
                    sizes="(max-width: 768px) 144px, 240px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#94A3B8]">
                    {transitionPreview?.mediaType === "tv" ? (
                      <Tv className="h-8 w-8 opacity-40" />
                    ) : (
                      <Film className="h-8 w-8 opacity-40" />
                    )}
                  </div>
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col md:hidden">
                {transitionPreview ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#94A3B8]">
                      <span className="rounded-md border border-[#253041] bg-[#151B24] px-2 py-0.5 text-[#F1F5F9]">
                        {transitionPreview.mediaType === "movie"
                          ? "Movie"
                          : "TV"}
                      </span>
                      {transitionPreview.year && (
                        <span>{transitionPreview.year}</span>
                      )}
                      {transitionPreview.rating != null && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#F1F5F9]">
                          <Star className="h-3 w-3 fill-[#FBBF24] text-[#FBBF24]" />
                          {transitionPreview.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight text-[#F1F5F9]">
                      {transitionPreview.title}
                    </h1>
                  </>
                ) : (
                  <div className="h-8 w-44 animate-pulse rounded-lg bg-[#1C2432]" />
                )}
              </div>
            </div>

            {/* Metadata + synopsis (instant when navigated from home/search) */}
            <div className="animate-content-fade flex flex-col justify-center">
              {transitionPreview ? (
                <>
                  <div className="hidden flex-wrap items-center gap-2 text-xs font-medium text-[#94A3B8] md:flex">
                    <span className="rounded-md border border-[#253041] bg-[#151B24] px-2 py-0.5 text-[#F1F5F9]">
                      {transitionPreview.mediaType === "movie"
                        ? "Movie"
                        : "TV Series"}
                    </span>
                    {transitionPreview.year && (
                      <span>{transitionPreview.year}</span>
                    )}
                    {transitionPreview.rating != null && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#F1F5F9]">
                        <Star className="h-3.5 w-3.5 fill-[#FBBF24] text-[#FBBF24]" />
                        {transitionPreview.rating.toFixed(1)}
                      </span>
                    )}
                    <span className="h-4 w-16 animate-pulse rounded bg-[#1C2432]" />
                  </div>
                  <h1 className="mt-3 hidden text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl md:block">
                    {transitionPreview.title}
                  </h1>
                </>
              ) : (
                <div className="h-10 w-64 animate-pulse rounded-lg bg-[#1C2432]" />
              )}

              {/* Genre chips skeleton */}
              <div className="mt-4 flex gap-2">
                <div className="h-6 w-20 animate-pulse rounded-full bg-[#1C2432]" />
                <div className="h-6 w-24 animate-pulse rounded-full bg-[#1C2432]" />
              </div>

              {/* Overview (real text if already known, otherwise shimmer) */}
              {transitionPreview?.overview ? (
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#F1F5F9]/90 sm:text-base md:mt-5">
                  {transitionPreview.overview}
                </p>
              ) : (
                <div className="mt-5 space-y-2.5">
                  <div className="h-4 w-full max-w-xl animate-pulse rounded bg-[#1C2432]" />
                  <div className="h-4 w-4/5 max-w-lg animate-pulse rounded bg-[#1C2432]" />
                </div>
              )}

              {/* Action button skeleton */}
              <div className="mt-6 flex gap-3">
                <div className="h-10 w-40 animate-pulse rounded-lg bg-[#1C2432]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Where to Watch loading skeleton */}
      <section
        className="animate-content-fade mx-auto max-w-6xl px-4 py-10 sm:px-6"
        style={{ animationDelay: "70ms" }}
      >
        <div className="rounded-2xl border border-[#253041] bg-[#151B24] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253041] pb-5">
            <div className="space-y-2">
              <div className="h-6 w-56 animate-pulse rounded bg-[#1C2432]" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded bg-[#1C2432]" />
            </div>
            <div className="h-8 w-32 animate-pulse rounded-lg bg-[#1C2432]" />
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="flex items-center gap-3 rounded-xl border border-[#253041] bg-[#0D1117] p-3"
              >
                <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-[#1C2432]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-28 animate-pulse rounded bg-[#1C2432]" />
                  <div className="h-3 w-16 animate-pulse rounded bg-[#1C2432]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
