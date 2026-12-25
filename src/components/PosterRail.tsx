"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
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

const GAP_PX = 16;

export function PosterRail({ section }: PosterRailProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const targetScrollRef = useRef<number | null>(null);
  const metricsRef = useRef({ maxScroll: 0, clientWidth: 0, cardStride: 200 });

  // Desktop mouse drag-to-scroll state (pure refs = zero React re-renders while dragging)
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
  });

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const measureMetrics = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const cardWidth = firstCard ? firstCard.offsetWidth : 184;
    const clientWidth = el.clientWidth;
    const maxScroll = Math.max(0, el.scrollWidth - clientWidth);
    metricsRef.current = {
      maxScroll,
      clientWidth,
      cardStride: cardWidth + GAP_PX,
    };
  }, []);

  const syncEdgeState = useCallback(
    (scrollLeft: number) => {
      savedRailScroll.set(section.id, scrollLeft);
      const { maxScroll } = metricsRef.current;
      const nextLeft = scrollLeft > 4;
      const nextRight = scrollLeft < maxScroll - 4;
      setCanScrollLeft((prev) => (prev === nextLeft ? prev : nextLeft));
      setCanScrollRight((prev) => (prev === nextRight ? prev : nextRight));
    },
    [section.id]
  );

  const cancelAnimation = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    targetScrollRef.current = null;
    if (scrollRef.current) {
      scrollRef.current.style.scrollSnapType = "";
    }
  }, []);

  // Restore horizontal carousel scroll BEFORE reverse FLIP morph measures card rects
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    measureMetrics();
    const prev = savedRailScroll.get(section.id);
    if (typeof prev === "number" && prev > 0) {
      el.scrollLeft = prev;
    }
    syncEdgeState(el.scrollLeft);
  }, [measureMetrics, section.id, syncEdgeState]);

  useEffect(() => {
    const handleResize = () => {
      const el = scrollRef.current;
      if (!el) return;
      measureMetrics();
      syncEdgeState(el.scrollLeft);
    };
    window.addEventListener("resize", handleResize, { passive: true });
    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimation();
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, [cancelAnimation, measureMetrics, section.items.length, syncEdgeState]);

  // Throttle native onScroll edge checks to once per animation frame (zero layout thrashing)
  const handleScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = scrollRef.current;
      if (el) syncEdgeState(el.scrollLeft);
    });
  }, [syncEdgeState]);

  const animateTo = useCallback(
    (rawTarget: number, duration = 480) => {
      const el = scrollRef.current;
      if (!el) return;

      measureMetrics();
      const { maxScroll } = metricsRef.current;
      const target = Math.max(0, Math.min(maxScroll, rawTarget));

      if (Math.abs(target - el.scrollLeft) < 2) return;

      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      if (prefersReducedMotion) {
        el.scrollLeft = target;
        syncEdgeState(target);
        return;
      }

      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }

      const startLeft = el.scrollLeft;
      const distance = target - startLeft;
      const startTime = performance.now();

      targetScrollRef.current = target;
      el.style.scrollSnapType = "none";

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const current = startLeft + distance * easeOutQuint(progress);

        el.scrollLeft = current;

        if (progress < 1) {
          animFrameRef.current = requestAnimationFrame(tick);
        } else {
          animFrameRef.current = null;
          targetScrollRef.current = null;
          el.style.scrollSnapType = "";
          syncEdgeState(target);
        }
      };

      animFrameRef.current = requestAnimationFrame(tick);
    },
    [measureMetrics, syncEdgeState]
  );

  // Card-aligned paging: lands cleanly on whole-card boundaries
  const scrollByPage = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    measureMetrics();

    const { clientWidth, cardStride } = metricsRef.current;
    const visibleCards = Math.max(2, Math.floor(clientWidth / cardStride));
    const pageStep = visibleCards * cardStride;

    const base = targetScrollRef.current ?? el.scrollLeft;
    const rawTarget = direction === "left" ? base - pageStep : base + pageStep;
    const snappedTarget = Math.round(rawTarget / cardStride) * cardStride;

    animateTo(snappedTarget, 500);
  };

  // Desktop mouse drag-to-scroll with smooth momentum coast on release
  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;

    cancelAnimation();
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocity: 0,
    };
    el.style.scrollSnapType = "none";
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    const el = scrollRef.current;
    if (!el) return;

    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 6) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const now = performance.now();
    const dt = Math.max(1, now - drag.lastTime);
    drag.velocity = (drag.lastX - e.clientX) / dt; // px per ms
    drag.lastX = e.clientX;
    drag.lastTime = now;

    el.scrollLeft = drag.startScrollLeft - dx;
  };

  const finishDrag = () => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;

    const el = scrollRef.current;
    if (!el) return;

    if (drag.moved && Math.abs(drag.velocity) > 0.15) {
      // Smooth inertia coast snapped to nearest card edge
      const { cardStride } = metricsRef.current;
      const projected = el.scrollLeft + drag.velocity * 220;
      const snapped = Math.round(projected / cardStride) * cardStride;
      animateTo(snapped, 420);
    } else {
      el.style.scrollSnapType = "";
      syncEdgeState(el.scrollLeft);
    }
  };

  // Prevent accidental navigation when the user finished dragging the carousel
  const handleClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.moved = false;
    }
  };

  if (section.items.length === 0) return null;

  const isServicesSection = section.accent === "services";

  return (
    <section
      className="group/rail"
      style={{ contain: "layout style" }}
    >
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
          onScroll={handleScroll}
          onWheel={cancelAnimation}
          onTouchStart={cancelAnimation}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={finishDrag}
          onMouseLeave={finishDrag}
          onClickCapture={handleClickCapture}
          className="no-scrollbar -mx-3 -my-3 flex cursor-grab select-none snap-x snap-mandatory gap-4 overflow-x-auto px-3 py-3 scroll-px-3 active:cursor-grabbing"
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
          className={`pointer-events-none absolute -inset-y-3 -left-3 z-10 w-12 bg-gradient-to-r from-[#0D1117] via-[#0D1117]/75 to-transparent transition-opacity duration-200 sm:w-20 ${
            canScrollLeft ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Right edge fade mask */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-y-3 -right-3 z-10 w-12 bg-gradient-to-l from-[#0D1117] via-[#0D1117]/75 to-transparent transition-opacity duration-200 sm:w-20 ${
            canScrollRight ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Floating Left arrow (GPU-friendly translucent surface without live backdrop-blur) */}
        <button
          type="button"
          onClick={() => scrollByPage("left")}
          disabled={!canScrollLeft}
          aria-label={`Scroll ${section.title} left`}
          className={`absolute left-2 top-[38%] z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/[0.18] bg-[#161E2C]/92 text-[#F1F5F9] shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-[transform,opacity,background-color,border-color] duration-200 hover:scale-105 hover:border-white/[0.32] hover:bg-[#1E293B] active:scale-95 sm:flex ${
            canScrollLeft
              ? "opacity-80 group-hover/rail:opacity-100"
              : "pointer-events-none scale-90 opacity-0"
          }`}
        >
          <ChevronLeft className="h-5 w-5 stroke-[2.2]" />
        </button>

        {/* Floating Right arrow (GPU-friendly translucent surface without live backdrop-blur) */}
        <button
          type="button"
          onClick={() => scrollByPage("right")}
          disabled={!canScrollRight}
          aria-label={`Scroll ${section.title} right`}
          className={`absolute right-2 top-[38%] z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/[0.18] bg-[#161E2C]/92 text-[#F1F5F9] shadow-[0_8px_24px_rgba(0,0,0,0.5)] transition-[transform,opacity,background-color,border-color] duration-200 hover:scale-105 hover:border-white/[0.32] hover:bg-[#1E293B] active:scale-95 sm:flex ${
            canScrollRight
              ? "opacity-80 group-hover/rail:opacity-100"
              : "pointer-events-none scale-90 opacity-0"
          }`}
        >
          <ChevronRight className="h-5 w-5 stroke-[2.2]" />
        </button>
      </div>
    </section>
  );
}
