"use client";

interface CachedEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CachedEntry<unknown>>();
const STORAGE_PREFIX = "streaming-on:cache:v1:";

export const CLIENT_CACHE_TTL = {
  HOME: 15 * 60 * 1000, // 15 minutes
  SEARCH: 10 * 60 * 1000, // 10 minutes
  TITLE: 30 * 60 * 1000, // 30 minutes
} as const;

export function getClientCache<T>(key: string): T | null {
  const now = Date.now();

  const inMem = memoryCache.get(key);
  if (inMem) {
    if (now <= inMem.expiresAt) {
      return inMem.value as T;
    }
    memoryCache.delete(key);
  }

  if (typeof window === "undefined") return null;

  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry<T>;
    if (now > parsed.expiresAt) {
      sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      return null;
    }
    memoryCache.set(key, parsed);
    return parsed.value;
  } catch {
    return null;
  }
}

export function setClientCache<T>(
  key: string,
  value: T,
  ttlMs: number
): void {
  const entry: CachedEntry<T> = {
    value,
    expiresAt: Date.now() + ttlMs,
  };
  memoryCache.set(key, entry);

  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}
