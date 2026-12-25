"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { HomeSection } from "@/shared/schemas";
import { TitleCard } from "@/components/TitleCard";

interface PosterRailProps {
  section: HomeSection;
}

/** Preserves horizontal scroll position per rail across back-navigations */
const savedRailScroll = new Map<string, number>();

/** Smooth Apple-like deceleration curve (quintic ease-out) */
function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

export function PosterRail({ section }: PosterRailProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number | null>(null);
  const targetScrollRef = useRef<number | null>(null);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    savedRailScroll.set(section.id, scrollLeft);
    setCanScrollLeft(scrollLeft > 4);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
  }, [section.id]);

  // Restore horizontal carousel scroll BEFORE reverse FLIP morph measures card rects
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const prev = savedRailScroll.get(section.id);
    if (typeof prev === "number" && prev > 0) {
      el.scrollLeft = prev;
    }
    updateScrollState();
  }, [section.id, updateScrollState]);

  const cancelAnimation = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    targetScrollRef.current = null;
    setIsAnimating(false);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener("resize", updateScrollState);
    return () => {
      window.removeEventListener("resize", updateScrollState);
      cancelAnimation();
    };
  }, [cancelAnimation, section.items.length, updateScrollState]);

  const scrollByAmount = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const step = Math.max(360, Math.round(el.clientWidth * 0.8));

    // Accumulate target smoothly if clicked rapidly
    const base = targetScrollRef.current ?? el.scrollLeft;
    const rawTarget = direction === "left" ? base - step : base + step;
    const target = Math.max(0, Math.min(maxScroll, rawTarget));

    if (Math.abs(target - el.scrollLeft) < 2) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      el.scrollLeft = target;
      updateScrollState();
      return;
    }

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
    }

    const startLeft = el.scrollLeft;
    const distance = target - startLeft;
    const duration = 560;
    const startTime = performance.now();

    targetScrollRef.current = target;
    setIsAnimating(true);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeOutQuint(progress);

      el.scrollLeft = startLeft + distance * eased;
      updateScrollState();

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(tick);
      } else {
        animFrameRef.current = null;
        targetScrollRef.current = null;
        setIsAnimating(false);
      }
    };

    animFrameRef.current = requestAnimationFrame(tick);
  };

  if (section.items.length === 0) return null;

  const isServicesSection = section.accent === "services";

  return (
    <section className="group/rail">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold tracking-tight text-[#F1F5F9] sm:text-xl">
              {section.title}
            </h2>
            {isServicesSection && (
              <span className="rounded-full bg-[#34D399]/15 px-2.5 py-0.5 text-xs font-semibold text-[#34D399]">
                Your services
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#94A3B8] sm:text-sm">
            {section.subtitle}
          </p>
        </div>
      </div>

      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={updateScrollState}
          onWheel={cancelAnimation}
          onTouchStart={cancelAnimation}
          className={`no-scrollbar -mx-3 -my-3 flex gap-4 overflow-x-auto px-3 py-3 scroll-px-3 ${
            isAnimating ? "" : "snap-x snap-mandatory"
          }`}
        >
          {section.items.map((item) => (
            <div
              key={`${section.id}-${item.mediaType}-${item.id}`}
              className="w-[152px] shrink-0 snap-start sm:w-[172px] md:w-[184px]"
            >
              <TitleCard title={item} transitionScope={section.id} />
            </div>
          ))}
        </div>

        {/* Left edge fade mask */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-y-3 -left-3 z-10 w-12 bg-gradient-to-r from-[#0D1117] via-[#0D1117]/75 to-transparent transition-opacity duration-300 sm:w-20 ${
            canScrollLeft ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Right edge fade mask */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-y-3 -right-3 z-10 w-12 bg-gradient-to-l from-[#0D1117] via-[#0D1117]/75 to-transparent transition-opacity duration-300 sm:w-20 ${
            canScrollRight ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Floating Apple-style frosted-glass Left arrow */}
        <button
          type="button"
          onClick={() => scrollByAmount("left")}
          disabled={!canScrollLeft}
          aria-label={`Scroll ${section.title} left`}
          className={`absolute left-2 top-[38%] z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/[0.16] bg-white/[0.1] text-[#F1F5F9] shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all duration-300 hover:scale-105 hover:border-white/[0.3] hover:bg-white/[0.18] active:scale-95 sm:flex ${
            canScrollLeft
              ? "opacity-75 group-hover/rail:opacity-100"
              : "pointer-events-none scale-90 opacity-0"
          }`}
        >
          <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
        </button>

        {/* Floating Apple-style frosted-glass Right arrow */}
        <button
          type="button"
          onClick={() => scrollByAmount("right")}
          disabled={!canScrollRight}
          aria-label={`Scroll ${section.title} right`}
          className={`absolute right-2 top-[38%] z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/[0.16] bg-white/[0.1] text-[#F1F5F9] shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all duration-300 hover:scale-105 hover:border-white/[0.3] hover:bg-white/[0.18] active:scale-95 sm:flex ${
            canScrollRight
              ? "opacity-75 group-hover/rail:opacity-100"
              : "pointer-events-none scale-90 opacity-0"
          }`}
        >
          <ChevronRight className="h-5 w-5 stroke-[2.2]" />
        </button>
      </div>
    </section>
  );
}
