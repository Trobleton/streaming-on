"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link, { type LinkProps } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getImageProps } from "next/image";
import { preload } from "react-dom";
import { getTmdbImageUrl, type MediaType } from "@/shared/schemas";

export interface TransitionPreview {
  title: string;
  mediaType: MediaType;
  posterPath: string | null;
  backdropPath?: string | null;
  year: string | null;
  rating?: number | null;
  overview?: string;
}

export const detailPosterSizes = "(max-width: 640px) 112px, (max-width: 768px) 144px, 240px";

function preloadPoster(path?: string | null) {
  if (!path) return;
  const src = getTmdbImageUrl(path, "w500");
  if (!src) return;
  const { props } = getImageProps({ src, alt: "", fill: true, sizes: detailPosterSizes });
  preload(props.src, { as: "image", imageSrcSet: props.srcSet, imageSizes: props.sizes });
}

interface Selection {
  posterKey: string;
  instanceId: string;
  preview: TransitionPreview;
}

interface ViewTransitionContextValue {
  transitionPreview: TransitionPreview | null;
  lastPosterKey: string | null;
  lastReturnUrl: string;
  startMorphToDetail: (source: HTMLElement, selection: Selection) => void;
  startMorphToList: (source: HTMLElement) => void;
}

const ViewTransitionContext = createContext<ViewTransitionContextValue>({
  transitionPreview: null,
  lastPosterKey: null,
  lastReturnUrl: "/",
  startMorphToDetail: () => {},
  startMorphToList: () => {},
});

interface PosterFlight {
  key: string;
  attach: (target: HTMLElement) => void;
  cancel: () => void;
}

let flight: PosterFlight | null = null;

export function usePosterTarget(key: string | null, ref: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    if (ref.current && flight?.key === key) flight.attach(ref.current);
  }, [key, ref]);
}

function flyPoster(source: HTMLElement, from: DOMRect, to: DOMRect, key: string) {
  const image = source.querySelector<HTMLImageElement>("[data-active-poster] img")
    ?? source.querySelector("img");
  if (!image?.naturalWidth || !from.width || !from.height || !to.width ||
      typeof source.animate !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const flyer = document.createElement("img");
  flyer.src = image.currentSrc || image.src;
  flyer.alt = "";
  Object.assign(flyer.style, {
    position: "fixed",
    left: from.left + "px",
    top: from.top + "px",
    width: from.width + "px",
    height: from.height + "px",
    maxWidth: "none",
    objectFit: "cover",
    borderRadius: "12px",
    zIndex: "9999",
    pointerEvents: "none",
    transformOrigin: "top left",
  });
  document.body.appendChild(flyer);
  source.style.visibility = "hidden";

  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  const animation = flyer.animate(
    [
      { transform: "translate(0, 0) scale(1)" },
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
    ],
    { duration: 380, easing: "cubic-bezier(0.25, 0.75, 0.25, 1)", fill: "forwards" }
  );

  let target: HTMLElement | undefined;
  function cancel() {
    if (flight?.cancel !== cancel) return;
    flight = null;
    clearTimeout(timeout);
    window.removeEventListener("resize", cancel);
    animation.cancel();
    source.style.visibility = "";
    if (target) target.style.visibility = "";
    flyer.remove();
  }

  function handOff() {
    if (!target?.isConnected || animation.playState !== "finished") return;
    const destination = target;
    const poster = destination.querySelector("img");
    if (!poster || poster.complete) return cancel();
    poster.decode().catch(() => {}).then(() => {
      if (target === destination) cancel();
    });
  }

  // The loading fallback and the final page can both mount during one flight.
  flight = {
    key,
    cancel,
    attach(next) {
      if (target) target.style.visibility = "";
      target = next;
      target.style.visibility = "hidden";
      handOff();
    },
  };
  const timeout = window.setTimeout(cancel, 1800);
  window.addEventListener("resize", cancel);
  animation.onfinish = handOff;
  animation.oncancel = cancel;
}

export function ViewTransitionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [transitionPreview, setTransitionPreview] =
    useState<TransitionPreview | null>(null);
  const [lastPosterKey, setLastPosterKey] = useState<string | null>(null);
  const [lastReturnUrl, setLastReturnUrl] = useState<string>("/");

  const detailSlot = useRef<HTMLDivElement>(null);
  const returnSlot = useRef<{ key: string; rect: DOMRect } | null>(null);
  const savedScrollYRef = useRef<number | null>(null);
  const savedReturnPathRef = useRef<string>("/");
  const shouldRestoreScrollRef = useRef(false);

  // Also restore scroll when using the browser Back button
  useEffect(() => {
    const handlePopState = () => {
      flight?.cancel();
      shouldRestoreScrollRef.current = true;
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useLayoutEffect(() => {
    if (pathname === savedReturnPathRef.current && shouldRestoreScrollRef.current) {
      shouldRestoreScrollRef.current = false;
      const targetY = savedScrollYRef.current;
      if (targetY !== null) {
        window.scrollTo({ top: targetY, behavior: "instant" });
        requestAnimationFrame(() => {
          window.scrollTo({ top: targetY, behavior: "instant" });
        });
      }
    }
  }, [pathname]);

  const startMorphToDetail = useCallback((source: HTMLElement, selection: Selection) => {
    const rect = source.getBoundingClientRect();
    // The card can be tilted and enlarged on hover. Return to its resting bounds.
    const width = source.offsetWidth;
    const height = source.offsetHeight;
    const restingRect = new DOMRect(
      rect.left + (rect.width - width) / 2,
      rect.top + (rect.height - height) / 2,
      width,
      height
    );
    returnSlot.current = source.querySelector("img") && width
      ? { key: selection.instanceId, rect: restingRect }
      : null;
    if (detailSlot.current) {
      flyPoster(source, rect, detailSlot.current.getBoundingClientRect(), selection.posterKey);
    }
    savedScrollYRef.current = window.scrollY;
    savedReturnPathRef.current = window.location.pathname;
    setLastReturnUrl(window.location.pathname + window.location.search);
    setTransitionPreview(selection.preview);
    setLastPosterKey(selection.posterKey);
  }, []);

  const startMorphToList = useCallback((source: HTMLElement) => {
    shouldRestoreScrollRef.current = true;
    const slot = returnSlot.current;
    if (slot) flyPoster(source, source.getBoundingClientRect(), slot.rect, slot.key);
  }, []);

  return (
    <ViewTransitionContext.Provider
      value={{
        transitionPreview,
        lastPosterKey,
        lastReturnUrl,
        startMorphToDetail,
        startMorphToList,
      }}
    >
      {/* Mirror the detail grid before the route mounts. */}
      <div aria-hidden="true" className="pointer-events-none invisible fixed inset-x-0 top-[132px] mx-auto max-w-6xl px-4 sm:top-[140px] sm:px-6 md:top-[144px]">
        <div ref={detailSlot} className="aspect-[2/3] w-[112px] sm:w-[144px] md:w-[240px]" />
      </div>
      {children}
    </ViewTransitionContext.Provider>
  );
}

export function useViewTransition() {
  return useContext(ViewTransitionContext);
}

interface TransitionLinkProps
  extends Omit<LinkProps, "href">,
    Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> {
  href: string;
  ref?: React.Ref<HTMLAnchorElement>;
  posterKey?: string;
  instanceId?: string;
  preview?: TransitionPreview;
  /** Optional ref to the poster element to measure before navigating */
  sourceRef?: React.RefObject<HTMLElement | null>;
  /** Set true on the "Back" button on detail pages to morph back to the list */
  morphBack?: boolean;
  children: ReactNode;
}

export function TransitionLink({
  href,
  posterKey,
  instanceId,
  preview,
  sourceRef,
  morphBack = false,
  onClick,
  onMouseEnter,
  onFocus,
  onPointerDown,
  children,
  ...rest
}: TransitionLinkProps) {
  const router = useRouter();
  const { startMorphToDetail, startMorphToList } = useViewTransition();

  const attachPoster = useCallback((el: HTMLAnchorElement | null) => {
    if (el?.querySelector("img") && instanceId && flight?.key === instanceId) {
      flight.attach(el);
    }
  }, [instanceId]);

  const handleMouseEnter = (e: MouseEvent<HTMLAnchorElement>) => {
    onMouseEnter?.(e);
    preloadPoster(preview?.posterPath);
    router.prefetch(href);
  };

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }

    flight?.cancel();
    const el = sourceRef?.current ?? e.currentTarget;
    if (morphBack) {
      startMorphToList(el);
    } else if (posterKey && instanceId && preview) {
      preloadPoster(preview.posterPath);
      startMorphToDetail(el, { posterKey, instanceId, preview });
    }
  };

  return (
    <Link
      href={href}
      ref={sourceRef ? undefined : attachPoster}
      scroll={morphBack ? false : rest.scroll}
      onMouseEnter={handleMouseEnter}
      onFocus={(event) => {
        onFocus?.(event);
        preloadPoster(preview?.posterPath);
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        preloadPoster(preview?.posterPath);
      }}
      onClick={handleClick}
      {...rest}
    >
      {children}
    </Link>
  );
}
