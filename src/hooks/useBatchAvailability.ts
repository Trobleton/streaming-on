"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  AvailabilitySnippet,
  BatchAvailabilityResponse,
  RegionCode,
} from "@/shared/schemas";
import {
  CLIENT_CACHE_TTL,
  getClientCache,
  setClientCache,
} from "@/lib/client-cache";

const inFlightRequests = new Map<
  string,
  Promise<Record<string, AvailabilitySnippet>>
>();

async function fetchAvailabilityChunk(
  chunk: string[],
  region: RegionCode
): Promise<Record<string, AvailabilitySnippet>> {
  const dedupeKey = `${region}:${chunk.join(",")}`;
  const existing = inFlightRequests.get(dedupeKey);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const params = new URLSearchParams({
        items: chunk.join(","),
        region,
      });
      const res = await fetch(`/api/v1/availability?${params.toString()}`);
      if (!res.ok) return {};
      const data = (await res.json()) as BatchAvailabilityResponse;
      for (const [k, snippet] of Object.entries(data.items)) {
        setClientCache(`avail:${region}:${k}`, snippet, CLIENT_CACHE_TTL.TITLE);
      }
      return data.items;
    } catch {
      return {};
    } finally {
      inFlightRequests.delete(dedupeKey);
    }
  })();

  inFlightRequests.set(dedupeKey, promise);
  return promise;
}

/**
 * Batch-fetches regional availability for an array of `movie:123` / `tv:456` keys.
 * Checks client cache per item, deduplicates in-flight requests, and chunks into
 * batches of 24 to stay within the `/api/v1/availability` cap.
 */
export function useBatchAvailability(
  itemKeys: string[],
  region: RegionCode,
  enabled = true
): {
  availabilityMap: Record<string, AvailabilitySnippet>;
  loading: boolean;
} {
  const [availabilityMap, setAvailabilityMap] = useState<
    Record<string, AvailabilitySnippet>
  >({});
  const [loading, setLoading] = useState(false);

  const normalizedKey = useMemo(
    () => Array.from(new Set(itemKeys)).join(","),
    [itemKeys]
  );

  useEffect(() => {
    if (!enabled || !normalizedKey) {
      setLoading(false);
      return;
    }

    const keys = normalizedKey.split(",");
    const cachedHits: Record<string, AvailabilitySnippet> = {};
    const missingKeys: string[] = [];

    for (const key of keys) {
      const cached = getClientCache<AvailabilitySnippet>(
        `avail:${region}:${key}`
      );
      if (cached) {
        cachedHits[key] = cached;
      } else {
        missingKeys.push(key);
      }
    }

    if (Object.keys(cachedHits).length > 0) {
      setAvailabilityMap((prev) => ({ ...prev, ...cachedHits }));
    }

    if (missingKeys.length === 0) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadMissing() {
      setLoading(true);
      try {
        const chunks: string[][] = [];
        for (let i = 0; i < missingKeys.length; i += 24) {
          chunks.push(missingKeys.slice(i, i + 24));
        }

        const results = await Promise.all(
          chunks.map((chunk) => fetchAvailabilityChunk(chunk, region))
        );

        if (!cancelled) {
          const merged: Record<string, AvailabilitySnippet> = {};
          for (const batch of results) {
            Object.assign(merged, batch);
          }
          if (Object.keys(merged).length > 0) {
            setAvailabilityMap((prev) => ({ ...prev, ...merged }));
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadMissing();
    return () => {
      cancelled = true;
    };
  }, [enabled, normalizedKey, region]);

  return { availabilityMap, loading };
}
