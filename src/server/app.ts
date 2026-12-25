import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  MediaTypeSchema,
  POPULAR_SERVICES,
  RegionCodeSchema,
  SearchFilterTypeSchema,
  SUPPORTED_REGIONS,
  TrendingWindowSchema,
  type AvailabilitySnippet,
  type BatchAvailabilityResponse,
  type HomeFeedResponse,
  type SearchResponse,
  type TitleDetailResponse,
  type TrendingResponse,
} from "@/shared/schemas";
import { CACHE_TTL, cacheStore } from "./cache";
import { getPostHogClient } from "./posthog";
import { logToPostHog } from "./posthog-logs";
import { getStreamingProvider } from "./providers";
import { rateLimit } from "./rate-limit";

/**
 * Standalone Hono API app mounted inside Next.js at /api/[[...route]].
 * When mobile (Expo) launches in Phase 2, this entire `src/server` folder
 * can be deployed as an independent service with zero route rewrites.
 */
export const apiApp = new Hono().basePath("/api");

function resolveCorsOrigin(origin: string): string | null {
  if (!origin) return null;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (siteUrl && origin === siteUrl) return origin;

  try {
    const { hostname, protocol } = new URL(origin);
    if (
      (protocol === "http:" || protocol === "https:") &&
      (hostname === "localhost" || hostname === "127.0.0.1")
    ) {
      return origin;
    }
    if (
      protocol === "https:" &&
      (hostname === "streaming-on.vercel.app" ||
        (hostname.startsWith("streaming-on-") &&
          hostname.endsWith(".vercel.app")))
    ) {
      return origin;
    }
  } catch {
    return null;
  }

  return null;
}

apiApp.use(
  "/v1/*",
  cors({
    origin: resolveCorsOrigin,
    allowMethods: ["GET", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

apiApp.use("/v1/*", rateLimit({ windowMs: 60_000, maxRequests: 120 }));

apiApp.get("/v1/health", (c) => {
  const provider = getStreamingProvider();
  return c.json({
    status: "ok",
    version: "v1",
    provider: provider.name,
    timestamp: new Date().toISOString(),
  });
});

apiApp.get("/v1/providers", (c) => {
  c.header(
    "Cache-Control",
    "public, s-maxage=86400, stale-while-revalidate=604800"
  );
  return c.json({
    regions: SUPPORTED_REGIONS,
    services: POPULAR_SERVICES,
  });
});

apiApp.get("/v1/search", async (c) => {
  const query = (c.req.query("q") ?? "").trim();
  const typeResult = SearchFilterTypeSchema.safeParse(
    c.req.query("type") ?? "all"
  );
  const regionResult = RegionCodeSchema.safeParse(
    (c.req.query("region") ?? "US").toUpperCase()
  );

  if (!typeResult.success) {
    return c.json({ error: "Invalid type parameter. Use all, movie, or tv." }, 400);
  }
  if (!regionResult.success) {
    return c.json({ error: "Unsupported region code." }, 400);
  }

  const provider = getStreamingProvider();
  c.header("X-Data-Source", provider.name);
  c.header(
    "Cache-Control",
    "public, s-maxage=3600, stale-while-revalidate=86400"
  );

  if (query.length < 2) {
    const empty: SearchResponse = {
      query,
      type: typeResult.data,
      region: regionResult.data,
      source: provider.name,
      results: [],
    };
    return c.json(empty);
  }

  const cacheKey = `search:${provider.name}:${typeResult.data}:${regionResult.data}:${query.toLowerCase()}`;
  const cached = await cacheStore.get<SearchResponse>(cacheKey);
  if (cached) {
    c.header("X-Cache", "HIT");
    return c.json(cached);
  }

  const results = await provider.search({
    query,
    type: typeResult.data,
    region: regionResult.data,
  });

  const payload: SearchResponse = {
    query,
    type: typeResult.data,
    region: regionResult.data,
    source: provider.name,
    results,
  };

  await cacheStore.set(cacheKey, payload, CACHE_TTL.SEARCH);
  logToPostHog("INFO", "search completed", {
    search_type: typeResult.data,
    region: regionResult.data,
    provider: provider.name,
    result_count: results.length,
  });
  c.header("X-Cache", "MISS");
  return c.json(payload);
});

apiApp.get("/v1/home", async (c) => {
  const typeResult = SearchFilterTypeSchema.safeParse(
    c.req.query("type") ?? "all"
  );
  const regionResult = RegionCodeSchema.safeParse(
    (c.req.query("region") ?? "US").toUpperCase()
  );

  if (!typeResult.success) {
    return c.json({ error: "Invalid type parameter. Use all, movie, or tv." }, 400);
  }
  if (!regionResult.success) {
    return c.json({ error: "Unsupported region code." }, 400);
  }

  const rawProviders = (c.req.query("providers") ?? "").trim();
  const providerIds = rawProviders
    ? Array.from(
        new Set(
          rawProviders
            .split(",")
            .map((v) => Number(v.trim()))
            .filter((n) => Number.isInteger(n) && n > 0)
        )
      ).sort((a, b) => a - b)
    : [];

  const provider = getStreamingProvider();
  c.header("X-Data-Source", provider.name);
  c.header(
    "Cache-Control",
    "public, s-maxage=3600, stale-while-revalidate=86400"
  );

  const cacheKey = `home:${provider.name}:${typeResult.data}:${regionResult.data}:${providerIds.join(",")}`;
  const cached = await cacheStore.get<HomeFeedResponse>(cacheKey);
  if (cached) {
    c.header("X-Cache", "HIT");
    return c.json(cached);
  }

  const feed = await provider.getHomeFeed({
    type: typeResult.data,
    region: regionResult.data,
    providerIds,
  });

  const payload: HomeFeedResponse = {
    type: typeResult.data,
    region: regionResult.data,
    source: provider.name,
    featured: feed.featured,
    featuredList: feed.featuredList,
    sections: feed.sections,
  };

  await cacheStore.set(cacheKey, payload, CACHE_TTL.TRENDING);
  c.header("X-Cache", "MISS");
  return c.json(payload);
});

apiApp.get("/v1/trending", async (c) => {
  const typeResult = SearchFilterTypeSchema.safeParse(
    c.req.query("type") ?? "all"
  );
  const windowResult = TrendingWindowSchema.safeParse(
    c.req.query("window") ?? "day"
  );
  const regionResult = RegionCodeSchema.safeParse(
    (c.req.query("region") ?? "US").toUpperCase()
  );

  if (!typeResult.success) {
    return c.json({ error: "Invalid type parameter. Use all, movie, or tv." }, 400);
  }
  if (!windowResult.success) {
    return c.json({ error: "Invalid window parameter. Use day or week." }, 400);
  }
  if (!regionResult.success) {
    return c.json({ error: "Unsupported region code." }, 400);
  }

  const provider = getStreamingProvider();
  c.header("X-Data-Source", provider.name);
  c.header(
    "Cache-Control",
    "public, s-maxage=3600, stale-while-revalidate=86400"
  );

  const cacheKey = `trending:${provider.name}:${typeResult.data}:${windowResult.data}:${regionResult.data}`;
  const cached = await cacheStore.get<TrendingResponse>(cacheKey);
  if (cached) {
    c.header("X-Cache", "HIT");
    return c.json(cached);
  }

  const results = await provider.trending({
    type: typeResult.data,
    window: windowResult.data,
    region: regionResult.data,
  });

  const payload: TrendingResponse = {
    type: typeResult.data,
    window: windowResult.data,
    region: regionResult.data,
    source: provider.name,
    results,
  };

  await cacheStore.set(cacheKey, payload, CACHE_TTL.TRENDING);
  c.header("X-Cache", "MISS");
  return c.json(payload);
});

apiApp.get("/v1/availability", async (c) => {
  const regionResult = RegionCodeSchema.safeParse(
    (c.req.query("region") ?? "US").toUpperCase()
  );
  if (!regionResult.success) {
    return c.json({ error: "Unsupported region code." }, 400);
  }

  const rawItems = (c.req.query("items") ?? "").trim();
  const parsedItems: { key: string; type: "movie" | "tv"; id: number }[] = [];
  const seen = new Set<string>();

  if (rawItems) {
    for (const part of rawItems.split(",")) {
      const [rawType, rawId] = part.trim().split(":");
      const typeRes = MediaTypeSchema.safeParse(rawType);
      const id = Number(rawId);
      if (!typeRes.success || !Number.isInteger(id) || id <= 0) continue;
      const key = `${typeRes.data}:${id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      parsedItems.push({ key, type: typeRes.data, id });
      if (parsedItems.length >= 24) break;
    }
  }

  const provider = getStreamingProvider();
  c.header("X-Data-Source", provider.name);
  c.header(
    "Cache-Control",
    "public, s-maxage=3600, stale-while-revalidate=86400"
  );

  const items: Record<string, AvailabilitySnippet> = {};

  await Promise.all(
    parsedItems.map(async ({ key, type, id }) => {
      const cacheKey = `title:${provider.name}:${type}:${id}:${regionResult.data}`;
      let detail = (await cacheStore.get<TitleDetailResponse>(cacheKey))?.title;

      if (!detail) {
        const fetched = await provider.getTitleDetail({
          type,
          id,
          region: regionResult.data,
        });
        if (fetched) {
          detail = fetched;
          await cacheStore.set(
            cacheKey,
            { source: provider.name, title: fetched } satisfies TitleDetailResponse,
            CACHE_TTL.TITLE_DETAIL
          );
        }
      }

      if (detail) {
        items[key] = {
          stream: detail.availability.stream,
          free: detail.availability.free,
          hasRentOrBuy:
            detail.availability.rent.length > 0 ||
            detail.availability.buy.length > 0,
        };
      }
    })
  );

  const payload: BatchAvailabilityResponse = {
    region: regionResult.data,
    source: provider.name,
    items,
  };

  return c.json(payload);
});

apiApp.get("/v1/titles/:type/:id", async (c) => {
  const typeResult = MediaTypeSchema.safeParse(c.req.param("type"));
  const id = Number(c.req.param("id"));
  const regionResult = RegionCodeSchema.safeParse(
    (c.req.query("region") ?? "US").toUpperCase()
  );

  if (!typeResult.success) {
    return c.json({ error: "Invalid media type. Use movie or tv." }, 400);
  }
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "Invalid title ID." }, 400);
  }
  if (!regionResult.success) {
    return c.json({ error: "Unsupported region code." }, 400);
  }

  const provider = getStreamingProvider();
  c.header("X-Data-Source", provider.name);
  c.header(
    "Cache-Control",
    "public, s-maxage=3600, stale-while-revalidate=86400"
  );

  const cacheKey = `title:${provider.name}:${typeResult.data}:${id}:${regionResult.data}`;
  const cached = await cacheStore.get<TitleDetailResponse>(cacheKey);
  if (cached) {
    c.header("X-Cache", "HIT");
    return c.json(cached);
  }

  const title = await provider.getTitleDetail({
    type: typeResult.data,
    id,
    region: regionResult.data,
  });

  if (!title) {
    logToPostHog("WARN", "title not found", {
      media_type: typeResult.data,
      region: regionResult.data,
      provider: provider.name,
    });
    return c.json({ error: "Title not found." }, 404);
  }

  const payload: TitleDetailResponse = {
    source: provider.name,
    title,
  };

  await cacheStore.set(cacheKey, payload, CACHE_TTL.TITLE_DETAIL);
  c.header("X-Cache", "MISS");
  return c.json(payload);
});

apiApp.onError(async (err, c) => {
  console.error("[Streaming On API Error]", err);
  const distinctId = c.req.header("x-posthog-distinct-id");
  const sessionId = c.req.header("x-posthog-session-id");
  // The error message is left out: it can carry upstream URLs or user input
  logToPostHog("ERROR", "api request failed", {
    route_path: c.req.routePath,
    error_type: err.name,
    ...(distinctId && { posthogDistinctId: distinctId }),
    ...(sessionId && { sessionId }),
  });
  // Hono handles the error here, so it never reaches Next's onRequestError
  await getPostHogClient()
    ?.captureExceptionImmediate(err, {
      distinctId: c.req.header("x-posthog-distinct-id"),
      properties: {
        $session_id: c.req.header("x-posthog-session-id"),
        route_path: c.req.routePath,
      },
    })
    .catch(() => {});
  return c.json(
    { error: "Upstream streaming data is temporarily unavailable." },
    502
  );
});
