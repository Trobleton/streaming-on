export interface CacheStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * In-memory TTL cache for Phase 1 MVP.
 * Designed behind CacheStore so Redis/Upstash can be dropped in for Phase 2
 * without modifying any route handlers.
 */
export class MemoryCacheStore implements CacheStore {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 1000) {
    this.maxEntries = maxEntries;
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    // Refresh insertion order for basic LRU behavior
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }
}

export const CACHE_TTL = {
  SEARCH: 3600, // 1 hour
  TRENDING: 86400, // 24 hours
  TITLE_DETAIL: 86400, // 24 hours
} as const;

const globalForCache = globalThis as unknown as {
  __streamingOnCacheStore?: CacheStore;
};

export const cacheStore: CacheStore =
  globalForCache.__streamingOnCacheStore ?? new MemoryCacheStore();

if (process.env.NODE_ENV !== "production") {
  globalForCache.__streamingOnCacheStore = cacheStore;
}
