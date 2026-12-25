import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiApp } from "@/server/app";
import { getCachedTitleDetail } from "@/server/queries";

const request = (path: string) => apiApp.request("/api/v1/" + path);
const offers = {
  results: {
    CA: { flatrate: [{ provider_id: 8, provider_name: "Netflix", logo_path: null }] },
    US: { rent: [{ provider_id: 2, provider_name: "Apple", logo_path: null }] },
  },
};

beforeEach(() => {
  vi.stubEnv("TMDB_API_KEY", "test");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([429, 503])("reports TMDB %i as retryable and lets the next lookup recover", async (status) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const id = 8000 + status;
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(new Response(null, { status }))
    .mockResolvedValueOnce(Response.json({ id, title: "Recovered", "watch/providers": offers })));
  const path = "titles/movie/" + id;
  const failed = await request(path);
  expect(failed.status).toBe(502);
  expect(failed.headers.get("cache-control")).toContain("no-store");
  expect((await request(path)).status).toBe(200);
});

it("preserves genuine TMDB 404s", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
  expect((await request("titles/movie/8404")).status).toBe(404);
});

it("shares the lightweight offer lookup across concurrent batches and separates regions", async () => {
  const fetcher = vi.fn(async (_url: string) => Response.json(offers));
  vi.stubGlobal("fetch", fetcher);
  const path = "availability?items=movie:101&region=";
  const [ca, duplicate] = await Promise.all([request(path + "CA"), request(path + "CA")]);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(new URL(fetcher.mock.calls[0][0]).pathname).toBe("/3/movie/101/watch/providers");
  expect((await ca.json()).items["movie:101"].stream[0].id).toBe(8);
  expect((await duplicate.json()).items["movie:101"].stream[0].id).toBe(8);
  const us = await request(path + "US");
  expect((await us.json()).items["movie:101"]).toMatchObject({ stream: [], hasRentOrBuy: true });
});

it("reuses server-rendered title data in the API and availability batches", async () => {
  const fetcher = vi.fn(async () => Response.json({ id: 102, title: "Example", "watch/providers": offers }));
  vi.stubGlobal("fetch", fetcher);
  await getCachedTitleDetail("movie", 102, "CA");
  expect((await request("titles/movie/102?region=CA")).status).toBe(200);
  const batch = await request("availability?items=movie:102&region=CA");
  expect((await batch.json()).items["movie:102"].stream[0].id).toBe(8);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("retains successful offers and retries failed items without caching partial batches", async () => {
  const fetcher = vi.fn(async (url: string) => url.includes("/103") ?
    new Response(null, { status: 503 }) : Response.json(offers));
  vi.stubGlobal("fetch", fetcher);
  const path = "availability?items=tv:103,movie:104&region=CA";
  const response = await request(path);
  expect(await response.json()).toMatchObject({ failed: ["tv:103"], items: { "movie:104": { stream: [{ id: 8 }] } } });
  expect(response.headers.get("cache-control")).toContain("no-store");
  fetcher.mockImplementation(async () => Response.json(offers));
  expect((await (await request(path)).json()).items["tv:103"].stream[0].id).toBe(8);
  expect(fetcher).toHaveBeenCalledTimes(3);
});

it("shares homepage offers with cards and avoids appending them again on detail", async () => {
  const movie = { id: 105, title: "Featured", backdrop_path: "/poster.jpg" };
  const fetcher = vi.fn(async (url: string) => {
    const { pathname } = new URL(url);
    if (pathname.endsWith("/watch/providers")) return Response.json(offers);
    if (pathname.endsWith("/movie/105")) return Response.json(movie);
    return Response.json({ results: pathname.includes("/trending/") ? [movie] : [] });
  });
  vi.stubGlobal("fetch", fetcher);
  const home = await request("home?type=movie&region=CA");
  expect((await home.json()).featured.id).toBe(105);
  const batch = await request("availability?items=movie:105&region=CA");
  expect((await batch.json()).items["movie:105"].stream[0].id).toBe(8);
  const detail = await request("titles/movie/105?region=CA");
  expect((await detail.json()).title.availability.stream[0].id).toBe(8);
  const urls = fetcher.mock.calls.map(([url]) => new URL(url));
  expect(urls.filter((url) => url.pathname.endsWith("/watch/providers"))).toHaveLength(1);
  const title = urls.find((url) => url.pathname.endsWith("/movie/105"));
  expect(title?.searchParams.get("append_to_response")).toBe("recommendations,videos");
});
