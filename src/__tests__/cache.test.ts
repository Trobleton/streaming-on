import { describe, expect, it } from "vitest";
import { MemoryCacheStore } from "@/server/cache";

describe("MemoryCacheStore", () => {
  it("stores and retrieves values before TTL expires", async () => {
    const cache = new MemoryCacheStore(10);
    await cache.set("k1", { ok: true }, 60);
    expect(await cache.get("k1")).toEqual({ ok: true });
  });

  it("evicts oldest entry when maxEntries is reached", async () => {
    const cache = new MemoryCacheStore(2);
    await cache.set("a", 1, 60);
    await cache.set("b", 2, 60);
    await cache.set("c", 3, 60);

    expect(await cache.get("a")).toBeNull();
    expect(await cache.get("b")).toBe(2);
    expect(await cache.get("c")).toBe(3);
  });
});
