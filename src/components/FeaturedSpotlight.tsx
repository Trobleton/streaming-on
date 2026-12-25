"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Play,
  Star,
} from "lucide-react";
import { getTmdbImageUrl, type TitleSummary } from "@/shared/schemas";
import { getTitlePath } from "@/shared/seo";
import { useWatchlist } from "@/components/PreferencesProvider";
import {
  playFlipMorph,
  TransitionLink,
  useViewTransition,
} from "@/components/ViewTransitionProvider";
import { BlurText } from "@/components/ui/BlurText";
import { ShinyText } from "@/components/ui/ShinyText";

interface FeaturedSpotlightProps {
  titles: TitleSummary[];
}

export function FeaturedSpotlight({ titles }: FeaturedSpotlightProps) {
  const { hydrated, isInWatchlist, toggleWatchlist } = useWatchlist();
  const { consumeMorph } = useViewTransition();
  const featuredPosterRef = useRef<HTMLAnchorElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = titles.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const active = titles[safeIndex];

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 7000);
    return () => clearInterval(timer);
  }, [count, paused]);

  const saved = active
    ? hydrated && isInWatchlist(active.id, active.mediaType)
    : false;
  const posterUrl = active ? getTmdbImageUrl(active.posterPath, "w500") : null;
  const href = active
    ? getTitlePath(active.mediaType, active.id, active.title)
    : "/";
  const activePosterKey = active ? `${active.mediaType}-${active.id}` : "";
  const activeFeaturedInstance = active ? `featured:${activePosterKey}` : "";
  const activePreview = active
    ? {
        title: active.title,
        mediaType: active.mediaType,
        posterPath: active.posterPath,
        backdropPath: active.backdropPath,
        year: active.year,
        rating: active.rating,
        overview: active.overview,
      }
    : undefined;

  useLayoutEffect(() => {
    if (!activeFeaturedInstance) return;
    const fromRect = consumeMorph("to-list", activeFeaturedInstance);
    const el = featuredPosterRef.current;
    if (!fromRect || !el) return;

    el.style.visibility = "hidden";
    const rafId = requestAnimationFrame(() => {
      playFlipMorph(el, fromRect);
    });
    return () => {
      cancelAnimationFrame(rafId);
      el.style.visibility = "";
    };
  }, [activeFeaturedInstance, consumeMorph]);

  if (!active) return null;

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-label="Featured titles"
      className="relative -mt-16 w-full overflow-hidden pt-20 sm:pt-24"
    >
      {/* Full-bleed edge-to-edge backdrop that melts seamlessly into #0D1117 */}
      <div className="pointer-events-none absolute inset-0">
          {titles.map((item, idx) => {
            const backdropUrl = getTmdbImageUrl(item.backdropPath, "w1280");
            if (!backdropUrl) return null;
            const isActive = idx === safeIndex;
            return (
              <div
                key={`${item.mediaType}-${item.id}`}
                className={`absolute inset-0 will-change-[transform,opacity] transition-[transform,opacity] duration-700 ease-out ${
                  isActive ? "scale-100 opacity-50" : "scale-105 opacity-0"
                }`}
              >
                <Image
                  src={backdropUrl}
                  alt=""
                  fill
                  priority={idx === 0}
                  sizes="100vw"
                  className="object-cover object-center"
                />
              </div>
            );
          })}

        {/* Multi-directional fades so the hero dissolves into the page canvas */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0D1117]/80 via-[#0D1117]/35 to-[#0D1117]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0D1117] via-[#0D1117]/70 to-[#0D1117]/30" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0D1117] to-transparent" />
      </div>

      {/* Content aligned to the main page container */}
      <div className="relative mx-auto max-w-6xl px-4 pb-6 sm:px-6">
        {/* Fixed-height hero body — zero layout shift between titles */}
            <div className="flex h-[300px] items-center justify-between gap-8 sm:h-[320px]">
              {/* Editorial copy with standardized slot heights */}
              <div className="flex h-full max-w-xl flex-col justify-center">
                {/* Fixed 1-line metadata row */}
                <div className="flex h-7 items-center gap-2.5 overflow-hidden text-xs font-medium text-[#94A3B8]">
                  <span className="inline-flex shrink-0 items-center rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-0.5">
                    <ShinyText
                      text={`Trending #${safeIndex + 1}`}
                      className="text-xs font-semibold"
                    />
                  </span>
                  <span className="shrink-0 rounded-md bg-white/[0.08] px-2 py-0.5 text-[#E2E8F0]">
                    {active.mediaType === "movie" ? "Movie" : "TV Series"}
                  </span>
                  {active.year && <span className="shrink-0">{active.year}</span>}
                  {active.rating !== null && (
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#F1F5F9]">
                      <Star className="h-3.5 w-3.5 fill-[#FBBF24] text-[#FBBF24]" />
                      {active.rating.toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Standardized 2-line title slot */}
                <div className="mt-3 flex h-[64px] items-center sm:h-[104px]">
                  <h1 className="line-clamp-2 text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-5xl sm:leading-[1.08]">
                    <TransitionLink
                      href={href}
                      posterKey={activePosterKey}
                      instanceId={activeFeaturedInstance}
                      preview={activePreview}
                      sourceRef={featuredPosterRef}
                      className="transition-colors hover:text-[#38BDF8]"
                    >
                      <BlurText
                        key={`${active.mediaType}-${active.id}`}
                        text={active.title}
                      />
                    </TransitionLink>
                  </h1>
                </div>

                {/* Standardized 2-line description slot */}
                <div className="mt-2 h-[42px] sm:h-[48px]">
                  <p className="line-clamp-2 text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                    {active.overview ||
                      "Explore regional streaming, rental, and purchase availability."}
                  </p>
                </div>

                {/* Action buttons */}
                <div className="mt-5 flex items-center gap-2.5 sm:gap-3">
                  <TransitionLink
                    href={href}
                    posterKey={activePosterKey}
                    instanceId={activeFeaturedInstance}
                    preview={activePreview}
                    sourceRef={featuredPosterRef}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#0B0F16] shadow-[0_0_28px_-6px_rgba(56,189,248,0.75)] transition-all hover:bg-[#7DD3FC] sm:flex-none sm:px-5"
                  >
                    <Play className="h-4 w-4 shrink-0 fill-current" />
                    <span className="truncate">Where to watch</span>
                  </TransitionLink>

                  <button
                    type="button"
                    onClick={() =>
                      toggleWatchlist({
                        id: active.id,
                        mediaType: active.mediaType,
                        title: active.title,
                        posterPath: active.posterPath,
                        year: active.year,
                      })
                    }
                    className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold backdrop-blur-md transition-all sm:px-4 ${
                      saved
                        ? "border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#38BDF8]"
                        : "border-white/[0.14] bg-[#0D1117]/65 text-[#F1F5F9] hover:border-white/[0.3] hover:bg-[#0D1117]/85"
                    }`}
                  >
                    {saved ? (
                      <>
                        <Check className="h-4 w-4 stroke-[2.5]" />
                        <span className="hidden sm:inline">In watchlist</span>
                        <span className="sm:hidden">Saved</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-4 w-4" />
                        <span className="hidden sm:inline">Add to watchlist</span>
                        <span className="sm:hidden">Save</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Floating Poster Preview on Desktop (crossfading smoothly with backdrop) */}
              {posterUrl && (
                <TransitionLink
                  ref={featuredPosterRef}
                  href={href}
                  posterKey={activePosterKey}
                  instanceId={activeFeaturedInstance}
                  preview={activePreview}
                  sourceRef={featuredPosterRef}
                  aria-label={`View ${active.title}`}
                  className="group relative hidden h-[288px] w-[192px] shrink-0 overflow-hidden rounded-2xl border border-white/[0.14] bg-[#151B24] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.95)] transition-transform duration-300 hover:-translate-y-1 lg:block"
                >
                  {titles.map((item, idx) => {
                    const itemPosterUrl = getTmdbImageUrl(
                      item.posterPath,
                      "w500"
                    );
                    if (!itemPosterUrl) return null;
                    const isActive = idx === safeIndex;
                    return (
                      <div
                        key={`${item.mediaType}-${item.id}`}
                        className={`absolute inset-0 will-change-[transform,opacity] transition-[transform,opacity] duration-700 ease-out ${
                          isActive
                            ? "z-10 scale-100 opacity-100"
                            : "pointer-events-none z-0 scale-95 opacity-0"
                        }`}
                      >
                        <Image
                          src={itemPosterUrl}
                          alt={item.title}
                          fill
                          sizes="192px"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                    );
                  })}
                </TransitionLink>
              )}
            </div>

            {/* Bottom Progress Indicators & Controls */}
            {count > 1 && (
              <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
                <div
                  role="tablist"
                  aria-label="Choose featured title"
                  className="flex flex-1 items-center gap-2.5"
                >
                  {titles.map((item, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={`${item.mediaType}-${item.id}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Show ${item.title}`}
                        onClick={() => setActiveIndex(idx)}
                        className="group flex flex-1 flex-col gap-1.5 py-1 text-left"
                      >
                        <span className="hidden truncate text-xs font-medium text-[#94A3B8] transition-colors group-hover:text-[#F1F5F9] md:block">
                          <span className={isActive ? "text-[#F1F5F9]" : ""}>
                            {item.title}
                          </span>
                        </span>
                        <span className="relative h-1 w-full overflow-hidden rounded-full bg-white/[0.12]">
                          {isActive && (
                            <span
                              key={`${safeIndex}-${paused}`}
                              className={`absolute inset-0 rounded-full bg-[#38BDF8] ${
                                paused ? "scale-x-100" : "animate-hero-progress"
                              }`}
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous featured title"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-[#0D1117]/70 text-[#CBD5E1] backdrop-blur-md transition-colors hover:border-[#38BDF8]/50 hover:text-[#F1F5F9]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next featured title"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-[#0D1117]/70 text-[#CBD5E1] backdrop-blur-md transition-colors hover:border-[#38BDF8]/50 hover:text-[#F1F5F9]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
      </div>
    </section>
  );
}
