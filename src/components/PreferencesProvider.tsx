"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import posthog from "posthog-js";
import {
  RegionCodeSchema,
  WatchlistItemSchema,
  type MediaType,
  type RegionCode,
  type WatchlistItem,
} from "@/shared/schemas";

const STORAGE_KEYS = {
  WATCHLIST: "cue:watchlist:v1",
  SERVICES: "cue:services:v1",
  REGION: "cue:region:v1",
} as const;

const REGION_COOKIE_NAME = "streaming_on_region";

function writeRegionCookie(code: RegionCode) {
  try {
    document.cookie = `${REGION_COOKIE_NAME}=${code}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // Ignore cookie write errors in restricted contexts
  }
}

const DEFAULT_REGION: RegionCode = (() => {
  const parsed = RegionCodeSchema.safeParse(
    process.env.NEXT_PUBLIC_DEFAULT_REGION ?? "US"
  );
  return parsed.success ? parsed.data : "US";
})();

export interface WatchlistInput {
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  year: string | null;
}

interface PreferencesContextValue {
  hydrated: boolean;
  // Watchlist
  watchlist: WatchlistItem[];
  isInWatchlist: (id: number, mediaType: MediaType) => boolean;
  isWatched: (id: number, mediaType: MediaType) => boolean;
  toggleWatchlist: (item: WatchlistInput) => void;
  toggleWatched: (id: number, mediaType: MediaType) => void;
  removeFromWatchlist: (id: number, mediaType: MediaType) => void;
  // My Services
  selectedServiceIds: number[];
  toggleService: (serviceId: number) => void;
  setServices: (serviceIds: number[]) => void;
  clearServices: () => void;
  // Region
  region: RegionCode;
  setRegion: (region: RegionCode) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function makeKey(id: number, mediaType: MediaType): string {
  return `${mediaType}:${id}`;
}

export function PreferencesProvider({
  children,
  initialRegion = DEFAULT_REGION,
}: {
  children: ReactNode;
  initialRegion?: RegionCode;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([]);
  const [region, setRegionState] = useState<RegionCode>(initialRegion);

  useEffect(() => {
    try {
      const rawWatchlist = localStorage.getItem(STORAGE_KEYS.WATCHLIST);
      if (rawWatchlist) {
        const parsed = JSON.parse(rawWatchlist);
        if (Array.isArray(parsed)) {
          const valid = parsed
            .map((entry) => WatchlistItemSchema.safeParse(entry))
            .filter((r) => r.success)
            .map((r) => r.data);
          setWatchlist(valid);
        }
      }

      const rawServices = localStorage.getItem(STORAGE_KEYS.SERVICES);
      if (rawServices) {
        const parsed = JSON.parse(rawServices);
        if (Array.isArray(parsed)) {
          setSelectedServiceIds(
            parsed.filter((n): n is number => typeof n === "number")
          );
        }
      }

      const rawRegion = localStorage.getItem(STORAGE_KEYS.REGION);
      if (rawRegion) {
        const parsed = RegionCodeSchema.safeParse(rawRegion);
        if (parsed.success) {
          setRegionState(parsed.data);
          writeRegionCookie(parsed.data);
        }
      } else {
        writeRegionCookie(initialRegion);
      }
    } catch {
      // Ignore storage read errors in restricted browser contexts
    } finally {
      setHydrated(true);
    }
  }, [initialRegion]);

  const persistWatchlist = useCallback((next: WatchlistItem[]) => {
    try {
      localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const persistServices = useCallback((next: number[]) => {
    try {
      localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const setRegion = useCallback((next: RegionCode) => {
    posthog.capture("region_changed", {
      region: next,
      previous_region: region,
    });
    setRegionState(next);
    writeRegionCookie(next);
    try {
      localStorage.setItem(STORAGE_KEYS.REGION, next);
    } catch {
      // Ignore quota errors
    }
  }, [region]);

  const watchlistMap = useMemo(() => {
    const map = new Map<string, WatchlistItem>();
    for (const item of watchlist) {
      map.set(makeKey(item.id, item.mediaType), item);
    }
    return map;
  }, [watchlist]);

  const isInWatchlist = useCallback(
    (id: number, mediaType: MediaType) =>
      watchlistMap.has(makeKey(id, mediaType)),
    [watchlistMap]
  );

  const isWatched = useCallback(
    (id: number, mediaType: MediaType) =>
      watchlistMap.get(makeKey(id, mediaType))?.watched ?? false,
    [watchlistMap]
  );

  const toggleWatchlist = useCallback(
    (input: WatchlistInput) => {
      // Captured outside the state updater, which React may run more than once
      const removing = watchlistMap.has(makeKey(input.id, input.mediaType));
      posthog.capture(
        removing ? "watchlist_title_removed" : "watchlist_title_added",
        {
          title_id: input.id,
          media_type: input.mediaType,
          title: input.title,
          watchlist_size: watchlist.length + (removing ? -1 : 1),
        }
      );
      setWatchlist((prev) => {
        const exists = prev.some(
          (item) => item.id === input.id && item.mediaType === input.mediaType
        );
        const next = exists
          ? prev.filter(
              (item) =>
                !(item.id === input.id && item.mediaType === input.mediaType)
            )
          : [
              {
                id: input.id,
                mediaType: input.mediaType,
                title: input.title,
                posterPath: input.posterPath,
                year: input.year,
                watched: false,
                addedAt: new Date().toISOString(),
              },
              ...prev,
            ];
        persistWatchlist(next);
        return next;
      });
    },
    [persistWatchlist, watchlist, watchlistMap]
  );

  const toggleWatched = useCallback(
    (id: number, mediaType: MediaType) => {
      const current = watchlistMap.get(makeKey(id, mediaType));
      if (current) {
        posthog.capture("watched_status_changed", {
          title_id: id,
          media_type: mediaType,
          title: current.title,
          watched: !current.watched,
        });
      }
      setWatchlist((prev) => {
        const next = prev.map((item) =>
          item.id === id && item.mediaType === mediaType
            ? { ...item, watched: !item.watched }
            : item
        );
        persistWatchlist(next);
        return next;
      });
    },
    [persistWatchlist, watchlistMap]
  );

  const removeFromWatchlist = useCallback(
    (id: number, mediaType: MediaType) => {
      const current = watchlistMap.get(makeKey(id, mediaType));
      if (current) {
        posthog.capture("watchlist_title_removed", {
          title_id: id,
          media_type: mediaType,
          title: current.title,
          watchlist_size: watchlist.length - 1,
        });
      }
      setWatchlist((prev) => {
        const next = prev.filter(
          (item) => !(item.id === id && item.mediaType === mediaType)
        );
        persistWatchlist(next);
        return next;
      });
    },
    [persistWatchlist, watchlist, watchlistMap]
  );

  const toggleService = useCallback(
    (serviceId: number) => {
      const removing = selectedServiceIds.includes(serviceId);
      const nextIds = removing
        ? selectedServiceIds.filter((id) => id !== serviceId)
        : [...selectedServiceIds, serviceId];
      posthog.capture("streaming_services_updated", {
        method: "quick_add",
        service_ids: nextIds,
        service_count: nextIds.length,
        added_count: removing ? 0 : 1,
        removed_count: removing ? 1 : 0,
      });
      setSelectedServiceIds((prev) => {
        const next = prev.includes(serviceId)
          ? prev.filter((id) => id !== serviceId)
          : [...prev, serviceId];
        persistServices(next);
        return next;
      });
    },
    [persistServices, selectedServiceIds]
  );

  const setServices = useCallback(
    (serviceIds: number[]) => {
      const unique = Array.from(new Set(serviceIds));
      posthog.capture("streaming_services_updated", {
        method: "drawer",
        service_ids: unique,
        service_count: unique.length,
        added_count: unique.filter((id) => !selectedServiceIds.includes(id))
          .length,
        removed_count: selectedServiceIds.filter((id) => !unique.includes(id))
          .length,
      });
      setSelectedServiceIds(unique);
      persistServices(unique);
    },
    [persistServices, selectedServiceIds]
  );

  const clearServices = useCallback(() => {
    setSelectedServiceIds([]);
    persistServices([]);
  }, [persistServices]);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      hydrated,
      watchlist,
      isInWatchlist,
      isWatched,
      toggleWatchlist,
      toggleWatched,
      removeFromWatchlist,
      selectedServiceIds,
      toggleService,
      setServices,
      clearServices,
      region,
      setRegion,
    }),
    [
      hydrated,
      watchlist,
      isInWatchlist,
      isWatched,
      toggleWatchlist,
      toggleWatched,
      removeFromWatchlist,
      selectedServiceIds,
      toggleService,
      setServices,
      clearServices,
      region,
      setRegion,
    ]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

function usePreferencesContext(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferencesContext must be used inside PreferencesProvider");
  }
  return ctx;
}

export function useWatchlist() {
  const {
    hydrated,
    watchlist,
    isInWatchlist,
    isWatched,
    toggleWatchlist,
    toggleWatched,
    removeFromWatchlist,
  } = usePreferencesContext();
  return {
    hydrated,
    watchlist,
    isInWatchlist,
    isWatched,
    toggleWatchlist,
    toggleWatched,
    removeFromWatchlist,
  };
}

export function useServices() {
  const {
    hydrated,
    selectedServiceIds,
    toggleService,
    setServices,
    clearServices,
  } = usePreferencesContext();
  return {
    hydrated,
    selectedServiceIds,
    toggleService,
    setServices,
    clearServices,
  };
}

export function useRegion() {
  const { hydrated, region, setRegion } = usePreferencesContext();
  return { hydrated, region, setRegion };
}
