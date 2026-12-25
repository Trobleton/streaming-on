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

/**
 * Plays a silky GPU-accelerated FLIP morph using a temporary `position: fixed`
 * top-layer clone (`z-index: 9999`) so the poster always flies smoothly ABOVE
 * all page content and is never clipped by overflow containers.
 */
export function playFlipMorph(el: HTMLElement, fromRect: MorphRect) {
  if (typeof el.animate !== "function") return;

  const toRect = el.getBoundingClientRect();
  if (toRect.width === 0 || toRect.height === 0) {
    el.style.visibility = "";
    return;
  }

  const dx = fromRect.left - toRect.left;
  const dy = fromRect.top - toRect.top;
  const sx = fromRect.width / toRect.width;
  const sy = fromRect.height / toRect.height;

  // Skip negligible movement
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && Math.abs(sx - 1) < 0.02) {
    el.style.visibility = "";
    return;
  }

  const img = el.querySelector("img");
  const imgSrc = img?.currentSrc || img?.src;

  // Fallback to direct element animation if there is no poster image
  if (!imgSrc) {
    el.style.visibility = "";
    el.animate(
      [
        {
          transformOrigin: "top left",
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
        },
        {
          transformOrigin: "top left",
          transform: "translate3d(0, 0, 0) scale(1, 1)",
        },
      ],
      {
        duration: 360,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      }
    );
    return;
  }

  // Create a standalone GPU-composited flying poster at the top of the viewport
  const flyer = document.createElement("div");
  flyer.style.position = "fixed";
  flyer.style.left = `${toRect.left}px`;
  flyer.style.top = `${toRect.top}px`;
  flyer.style.width = `${toRect.width}px`;
  flyer.style.height = `${toRect.height}px`;
  flyer.style.zIndex = "9999";
  flyer.style.pointerEvents = "none";
  flyer.style.borderRadius = "12px";
  flyer.style.overflow = "hidden";
  flyer.style.contain = "layout paint style";
  flyer.style.boxShadow = "0 16px 32px rgba(0, 0, 0, 0.55)";
  flyer.style.border = "1px solid rgba(255, 255, 255, 0.16)";
  flyer.style.transformOrigin = "top left";
  flyer.style.willChange = "transform";
  flyer.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;

  const cloneImg = document.createElement("img");
  cloneImg.src = imgSrc;
  cloneImg.alt = "";
  cloneImg.decoding = "sync";
  cloneImg.style.width = "100%";
  cloneImg.style.height = "100%";
  cloneImg.style.objectFit = "cover";
  cloneImg.style.display = "block";
  flyer.appendChild(cloneImg);

  el.style.visibility = "hidden";
  document.body.appendChild(flyer);

  // Start the compositor animation on the next paint frame so React's route commit doesn't steal frame 0
  requestAnimationFrame(() => {
    const anim = flyer.animate(
      [
        {
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
        },
        {
          transform: "translate3d(0, 0, 0) scale(1, 1)",
        },
      ],
      {
        duration: 340,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards",
      }
    );

    const cleanup = () => {
      el.style.visibility = "";
      flyer.remove();
    };

    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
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

    const el = sourceRef?.current ?? e.currentTarget;
    const domRect = el.getBoundingClientRect();
    const rect: MorphRect = {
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
