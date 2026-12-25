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
import type { MediaType } from "@/shared/schemas";

export interface TransitionPreview {
  title: string;
  mediaType: MediaType;
  posterPath: string | null;
  backdropPath?: string | null;
  year: string | null;
  rating?: number | null;
  overview?: string;
}

export interface MorphRect {
  src?: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface PendingMorph {
  direction: "to-detail" | "to-list";
  posterKey: string;
  instanceId: string | null;
  rect: MorphRect;
  timestamp: number;
}

interface ViewTransitionContextValue {
  transitionPreview: TransitionPreview | null;
  lastInstanceId: string | null;
  lastPosterKey: string | null;
  lastReturnUrl: string;
  startMorphToDetail: (params: {
    posterKey: string;
    instanceId: string;
    rect: MorphRect;
    preview: TransitionPreview;
  }) => void;
  startMorphToList: (rect: MorphRect) => void;
  consumeMorph: (
    direction: "to-detail" | "to-list",
    matchKey: string
  ) => MorphRect | null;
}

const ViewTransitionContext = createContext<ViewTransitionContextValue>({
  transitionPreview: null,
  lastInstanceId: null,
  lastPosterKey: null,
  lastReturnUrl: "/",
  startMorphToDetail: () => {},
  startMorphToList: () => {},
  consumeMorph: () => null,
});

interface PosterFlight {
  key?: string;
  target: HTMLElement;
  cancel: () => void;
}

let flight: PosterFlight | null = null;

export function playFlipMorph(
  el: HTMLElement,
  from: MorphRect | null,
  key?: string
) {
  // The loading fallback can be replaced by the detail page during the flight.
  if (!from) {
    if (flight && key && flight.key === key) {
      flight.target.style.visibility = "";
      flight.target = el;
      el.style.visibility = "hidden";
    }
    return;
  }

  flight?.cancel();
  el.style.visibility = "";
  if (
    !from.src || !from.width || !from.height ||
    typeof el.animate !== "function" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) return;

  const flyer = document.createElement("img");
  flyer.src = from.src;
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

  let animation: Animation | undefined;
  const current: PosterFlight = {
    key,
    target: el,
    cancel() {
      if (flight !== current) return;
      flight = null;
      animation?.cancel();
      current.target.style.visibility = "";
      flyer.remove();
    },
  };
  flight = current;
  el.style.visibility = "hidden";
  document.body.appendChild(flyer);

  // Next restores scroll after child layout effects. Measure in viewport coordinates then.
  requestAnimationFrame(() => {
    if (flight !== current) return;
    const to = current.target.getBoundingClientRect();
    if (!to.width || !to.height) return current.cancel();
    const dx = to.left - from.left;
    const dy = to.top - from.top;
    const sx = to.width / from.width;
    const sy = to.height / from.height;
    animation = flyer.animate(
      [
        { transform: "translate(0, 0) scale(1)" },
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
      ],
      { duration: 380, easing: "cubic-bezier(0.25, 0.75, 0.25, 1)", fill: "forwards" }
    );
    animation.oncancel = current.cancel;
    animation.onfinish = () => {
      const image = current.target.querySelector("img");
      if (!image || image.complete) return current.cancel();
      const timeout = window.setTimeout(current.cancel, 800);
      image.decode().catch(() => {}).finally(() => {
        clearTimeout(timeout);
        current.cancel();
      });
    };
  });
}

export function ViewTransitionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [transitionPreview, setTransitionPreview] =
    useState<TransitionPreview | null>(null);
  const [lastInstanceId, setLastInstanceId] = useState<string | null>(null);
  const [lastPosterKey, setLastPosterKey] = useState<string | null>(null);
  const [lastReturnUrl, setLastReturnUrl] = useState<string>("/");

  const pendingMorphRef = useRef<PendingMorph | null>(null);
  const savedScrollYRef = useRef<number | null>(null);
  const savedReturnPathRef = useRef<string>("/");
  const shouldRestoreScrollRef = useRef(false);

  // Also restore scroll when using the browser Back button
  useEffect(() => {
    const handlePopState = () => {
      shouldRestoreScrollRef.current = true;
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Restore saved scroll position BEFORE child useLayoutEffect runs reverse FLIP morph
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

  const startMorphToDetail = useCallback(
    (params: {
      posterKey: string;
      instanceId: string;
      rect: MorphRect;
      preview: TransitionPreview;
    }) => {
      if (typeof window !== "undefined") {
        savedScrollYRef.current = window.scrollY;
        savedReturnPathRef.current = window.location.pathname;
        setLastReturnUrl(
          `${window.location.pathname}${window.location.search}`
        );
      }
      setTransitionPreview(params.preview);
      setLastInstanceId(params.instanceId);
      setLastPosterKey(params.posterKey);
      pendingMorphRef.current = {
        direction: "to-detail",
        posterKey: params.posterKey,
        instanceId: params.instanceId,
        rect: params.rect,
        timestamp: Date.now(),
      };
    },
    []
  );

  const startMorphToList = useCallback(
    (rect: MorphRect) => {
      shouldRestoreScrollRef.current = true;
      if (!lastPosterKey) return;
      pendingMorphRef.current = {
        direction: "to-list",
        posterKey: lastPosterKey,
        instanceId: lastInstanceId,
        rect,
        timestamp: Date.now(),
      };
    },
    [lastInstanceId, lastPosterKey]
  );

  const consumeMorph = useCallback(
    (direction: "to-detail" | "to-list", matchKey: string): MorphRect | null => {
      const pending = pendingMorphRef.current;
      if (!pending) return null;

      // Expire stale morphs after 4 seconds
      if (Date.now() - pending.timestamp > 4000) {
        pendingMorphRef.current = null;
        return null;
      }

      if (pending.direction !== direction) return null;

      const matches =
        direction === "to-detail"
          ? pending.posterKey === matchKey
          : pending.instanceId === matchKey;

      if (!matches) return null;

      pendingMorphRef.current = null;
      return pending.rect;
    },
    []
  );

  return (
    <ViewTransitionContext.Provider
      value={{
        transitionPreview,
        lastInstanceId,
        lastPosterKey,
        lastReturnUrl,
        startMorphToDetail,
        startMorphToList,
        consumeMorph,
      }}
    >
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
  children,
  ...rest
}: TransitionLinkProps) {
  const router = useRouter();
  const { startMorphToDetail, startMorphToList } = useViewTransition();

  const handleMouseEnter = (e: MouseEvent<HTMLAnchorElement>) => {
    onMouseEnter?.(e);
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
    const image = el.querySelector("img");
    const domRect = el.getBoundingClientRect();
    const rect: MorphRect = {
      src: image?.currentSrc || image?.src,
      left: domRect.left,
      top: domRect.top,
      width: domRect.width,
      height: domRect.height,
    };

    if (morphBack) {
      startMorphToList(rect);
    } else if (posterKey && instanceId && preview) {
      startMorphToDetail({ posterKey, instanceId, rect, preview });
    }
    // Let Next.js <Link> navigate normally — zero browser freeze!
  };

  return (
    <Link
      href={href}
      scroll={morphBack ? false : rest.scroll}
      onMouseEnter={handleMouseEnter}
      onClick={handleClick}
      {...rest}
    >
      {children}
    </Link>
  );
}
