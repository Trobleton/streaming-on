import { afterEach, expect, it, vi } from "vitest";
import HomePage from "@/app/page";

const { cookie, geo, feed } = vi.hoisted(() => ({
  cookie: vi.fn(),
  geo: vi.fn(),
  feed: vi.fn(async () => ({ featured: null, featuredList: [], sections: [] })),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: cookie }),
  headers: async () => ({ get: geo }),
}));
vi.mock("@/components/HomeClient", () => ({ HomeClient: () => null }));
vi.mock("@/server/providers", () => ({
  getStreamingProvider: () => ({ name: "demo", getHomeFeed: feed }),
}));

afterEach(() => {
  vi.clearAllMocks();
});

it.each([
  ["gb", "CA", "GB"],
  [undefined, "CA", "CA"],
  ["XX", "ca", "CA"],
])("renders the home feed for cookie %s and country %s", async (value, country, region) => {
  cookie.mockReturnValue(value ? { value } : undefined);
  geo.mockReturnValue(country);
  const page = await HomePage();
  expect(feed).toHaveBeenCalledWith(expect.objectContaining({ region }));
  expect(page.props.children[1].props.initialRegion).toBe(region);
});
