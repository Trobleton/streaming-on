import { beforeAll, describe, expect, it } from "vitest";
import { apiApp } from "@/server/app";

describe("Hono /api/v1 endpoints (DemoProvider)", () => {
  beforeAll(() => {
    delete process.env.TMDB_API_KEY;
  });

  it("GET /api/v1/health returns ok and demo provider", async () => {
    const res = await apiApp.request("/api/v1/health");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.version).toBe("v1");
    expect(body.provider).toBe("demo");
  });

  it("GET /api/v1/providers returns supported regions and services with cache headers", async () => {
    const res = await apiApp.request("/api/v1/providers");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=86400");
    const body = await res.json();
    expect(Array.isArray(body.regions)).toBe(true);
    expect(Array.isArray(body.services)).toBe(true);
  });

  it("GET /api/v1/search validates query params and returns matching results", async () => {
    const badType = await apiApp.request("/api/v1/search?q=dune&type=invalid");
    expect(badType.status).toBe(400);

    const shortQuery = await apiApp.request("/api/v1/search?q=d&type=all&region=US");
    expect(shortQuery.status).toBe(200);
    expect((await shortQuery.json()).results).toEqual([]);

    const valid = await apiApp.request("/api/v1/search?q=dune&type=movie&region=US");
    expect(valid.status).toBe(200);
    const body = await valid.json();
    expect(body.results.length).toBeGreaterThan(0);
    expect(body.results[0].title).toContain("Dune");
  });

  it("GET /api/v1/home returns featuredList and sections", async () => {
    const res = await apiApp.request("/api/v1/home?type=all&region=US&providers=8,1899");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.featured).toBeTruthy();
    expect(body.featuredList.length).toBeGreaterThan(0);
    expect(body.sections[0].id).toBe("trending");
    expect(body.sections.some((s: { id: string }) => s.id === "on_your_services")).toBe(true);
  });

  it("GET /api/v1/availability batches valid items and ignores malformed ones", async () => {
    const res = await apiApp.request(
      "/api/v1/availability?items=movie:693134,bad:abc,tv:95396&region=US"
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items["movie:693134"]).toBeDefined();
    expect(body.items["tv:95396"]).toBeDefined();
    expect(body.items["bad:abc"]).toBeUndefined();
  });

  it("GET /api/v1/titles/:type/:id returns 404 for unknown titles", async () => {
    const res = await apiApp.request("/api/v1/titles/movie/999999999?region=US");
    expect(res.status).toBe(404);
  });
});
