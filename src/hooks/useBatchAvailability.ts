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

type Batch = Pick<BatchAvailabilityResponse, "items" | "failed">;

const inFlightRequests = new Map<string, Promise<Batch>>();

async function fetchAvailabilityChunk(
  chunk: string[],
  region: RegionCode
): Promise<Batch> {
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
      if (!res.ok) return { items: {}, failed: chunk };
      const data = (await res.json()) as BatchAvailabilityResponse;
      if (data.region !== region) return { items: {}, failed: chunk };
      for (const [k, snippet] of Object.entries(data.items)) {
        setClientCache(`avail:${region}:${k}`, snippet, CLIENT_CACHE_TTL.TITLE);
      }
      return data;
    } catch {
      return { items: {}, failed: chunk };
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
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    availabilityMap: Record<string, AvailabilitySnippet>;
    loading: boolean;
    failed: boolean;
  }>();

  const normalizedKey = useMemo(
    () => Array.from(new Set(itemKeys)).join(","),
    [itemKeys]
  );

  const requestKey = enabled && normalizedKey ? `${region}:${normalizedKey}` : "";

  useEffect(() => {
    if (!requestKey) return;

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

    setResult({
      key: requestKey,
      availabilityMap: cachedHits,
      loading: missingKeys.length > 0,
      failed: false,
    });
    if (missingKeys.length === 0) return;

    let cancelled = false;

    async function loadMissing() {
      const requests: Promise<Batch>[] = [];
      for (let i = 0; i < missingKeys.length; i += 24) {
        requests.push(fetchAvailabilityChunk(missingKeys.slice(i, i + 24), region));
      }
      const batches = await Promise.all(requests);
      if (cancelled) return;
      const merged = { ...cachedHits };
      for (const batch of batches) Object.assign(merged, batch.items);
      setResult({
        key: requestKey,
        availabilityMap: merged,
        loading: false,
        failed: batches.some((batch) => batch.failed?.length),
      });
    }

    loadMissing();
    return () => {
      cancelled = true;
    };
  }, [requestKey, normalizedKey, region, attempt]);

  const current = result?.key === requestKey ? result : undefined;
  return {
    availabilityMap: current?.availabilityMap ?? {},
    loading: current?.loading ?? Boolean(requestKey),
    failed: current?.failed ?? false,
    retry: () => setAttempt((n) => n + 1),
  };
}
