"use client";

import { memo, useLayoutEffect, useRef, type MouseEvent } from "react";
import Image from "next/image";
import { Bookmark, Check, Film, Star, Tv } from "lucide-react";
import { getTmdbImageUrl, type TitleSummary } from "@/shared/schemas";
import { getTitlePath } from "@/shared/seo";
import { useServices, useWatchlist } from "@/components/PreferencesProvider";
import {
  playFlipMorph,
  TransitionLink,
  useViewTransition,
} from "@/components/ViewTransitionProvider";

interface TitleCardProps {
  title: TitleSummary;
  /** Stable section scope so reverse View Transitions morph back to this exact card */
  transitionScope?: string;
}

const MAX_TILT_DEG = 7;

export const TitleCard = memo(function TitleCard({
  title,
  transitionScope = "grid",
}: TitleCardProps) {
  const { hydrated, isInWatchlist, toggleWatchlist } = useWatchlist();
  const { selectedServiceIds } = useServices();
  const { consumeMorph } = useViewTransition();

  const cardRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const saved = hydrated && isInWatchlist(title.id, title.mediaType);
  const posterUrl = getTmdbImageUrl(title.posterPath, "w342");
  const href = getTitlePath(title.mediaType, title.id, title.title);
  const posterKey = `${title.mediaType}-${title.id}`;
  const instanceId = `${transitionScope}:${posterKey}`;
  const preview = {
    title: title.title,
    mediaType: title.mediaType,
    posterPath: title.posterPath,
    backdropPath: title.backdropPath,
    year: title.year,
    rating: title.rating,
    overview: title.overview,
  };

  // Play reverse FLIP morph after parent page & carousel scroll positions are restored
  useLayoutEffect(() => {
    const fromRect = consumeMorph("to-list", instanceId);
    const el = cardRef.current;
    if (!fromRect || !el) return;

    el.style.visibility = "hidden";
    const rafId = requestAnimationFrame(() => {
      playFlipMorph(el, fromRect);
    });
    return () => {
      cancelAnimationFrame(rafId);
      el.style.visibility = "";
    };
  }, [consumeMorph, instanceId]);

  const matchedMyServices =
    hydrated &&
    selectedServiceIds.length > 0 &&
    Boolean(
      title.streamProviderIds?.some((pid) => selectedServiceIds.includes(pid))
    );

  // Direct DOM + rAF GPU transform updates (zero React re-renders on mousemove)
  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;

    const clientX = e.clientX;
    const clientY = e.clientY;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const rect = el.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width;
      const y = (clientY - rect.top) / rect.height;

      const rotateY = (x - 0.5) * 2 * MAX_TILT_DEG;
      const rotateX = (0.5 - y) * 2 * MAX_TILT_DEG;

      el.style.transition = "transform 90ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.03, 1.03, 1.03)`;

      if (glareRef.current) {
        glareRef.current.style.opacity = "1";
        glareRef.current.style.background = `radial-gradient(240px circle at ${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%, rgba(255, 255, 255, 0.2), transparent 62%)`;
      }
    });
  };

  const handleMouseLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const el = cardRef.current;
    if (el) {
      el.style.transition = "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)";
      el.style.transform =
        "perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)";
    }
    if (glareRef.current) {
      glareRef.current.style.opacity = "0";
    }
  };

  return (
    <article className="group flex flex-col">
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ willChange: "transform" }}
        className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-[#253041] bg-[#151B24] transition-[border-color] duration-200 hover:border-white/[0.22] motion-reduce:!transform-none"
      >
        <TransitionLink
          href={href}
          posterKey={posterKey}
          instanceId={instanceId}
          preview={preview}
          sourceRef={cardRef}
          className="block h-full w-full"
        >
          {posterUrl ? (
            <Image
              src={posterUrl}
              alt={title.title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-[#94A3B8]">
              {title.mediaType === "movie" ? (
                <Film className="h-8 w-8 opacity-50" />
              ) : (
                <Tv className="h-8 w-8 opacity-50" />
              )}
              <span className="line-clamp-2 text-xs font-medium">
                {title.title}
              </span>
            </div>
          )}
        </TransitionLink>

        {/* Subtle Apple TV+ specular light reflection following pointer */}
        <div
          ref={glareRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 motion-reduce:hidden"
        />

        {/* One-click Watchlist toggle */}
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
          aria-label={
            saved
              ? `Remove ${title.title} from watchlist`
              : `Add ${title.title} to watchlist`
          }
          className={`absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
            saved
              ? "border-[#38BDF8] bg-[#38BDF8] text-[#0D1117]"
              : "border-[#253041] bg-[#0D1117]/85 text-[#F1F5F9] hover:border-[#38BDF8] hover:text-[#38BDF8]"
          }`}
        >
          {saved ? (
            <Check className="h-4 w-4 stroke-[2.5]" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
        </button>

        {/* Availability status badge (emerald if on user's services, quiet slate if unavailable) */}
        {matchedMyServices ? (
          <span className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 rounded-md bg-[#0D1117]/90 px-2 py-0.5 text-[11px] font-semibold text-[#34D399] ring-1 ring-[#34D399]/40">
            On your services
          </span>
        ) : title.hasAnyOffer === false ? (
          <span
            title="No streaming, rental, or purchase offers listed in your region"
            className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 rounded-md bg-[#0D1117]/88 px-2 py-0.5 text-[11px] font-medium text-[#94A3B8] ring-1 ring-white/[0.12]"
          >
            Not available
          </span>
        ) : null}
      </div>

      <div className="mt-2.5 flex flex-col gap-1">
        <TransitionLink
          href={href}
          posterKey={posterKey}
          instanceId={instanceId}
          preview={preview}
          sourceRef={cardRef}
          className="line-clamp-1 text-sm font-semibold text-[#F1F5F9] transition-colors hover:text-[#38BDF8]"
        >
          {title.title}
        </TransitionLink>
        <div className="flex items-center justify-between text-xs text-[#94A3B8]">
          <span>
            {title.mediaType === "movie" ? "Movie" : "TV"}
            {title.year ? ` · ${title.year}` : ""}
          </span>
          {title.rating !== null && (
            <span className="inline-flex items-center gap-1 font-medium text-[#F1F5F9]">
              <Star className="h-3 w-3 fill-[#FBBF24] text-[#FBBF24]" />
              {title.rating.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
});
