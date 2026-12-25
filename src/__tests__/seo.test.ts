import { describe, expect, it } from "vitest";
import {
  buildAvailabilitySummary,
  buildTitleJsonLd,
  getTitlePath,
  parseTitleIdParam,
  slugifyTitle,
} from "@/shared/seo";
import type { TitleDetail } from "@/shared/schemas";

describe("SEO & URL slug helpers", () => {
  it("slugifies accented and punctuated titles cleanly", () => {
    expect(slugifyTitle("Dune: Part Two")).toBe("dune-part-two");
    expect(slugifyTitle("Shōgun")).toBe("shogun");
    expect(slugifyTitle("Spider-Man: Across the Spider-Verse")).toBe(
      "spider-man-across-the-spider-verse"
    );
  });

  it("builds and parses canonical title paths", () => {
    expect(getTitlePath("movie", 693134, "Dune: Part Two")).toBe(
      "/movie/693134-dune-part-two"
    );
    expect(parseTitleIdParam("693134-dune-part-two")).toBe(693134);
    expect(parseTitleIdParam("693134")).toBe(693134);
    expect(parseTitleIdParam("not-a-number")).toBeNull();
    expect(parseTitleIdParam("0-invalid")).toBeNull();
  });

  it("formats plain-English availability summaries accurately", () => {
    const summary = buildAvailabilitySummary("Dune: Part Two", "2024", {
      region: "US",
      link: null,
      free: [],
      stream: [{ id: 1899, name: "Max", logoPath: null }],
      rent: [{ id: 2, name: "Apple TV", logoPath: null }],
      buy: [{ id: 2, name: "Apple TV", logoPath: null }],
    });

    expect(summary).toContain("United States");
    expect(summary).toContain("Dune: Part Two (2024)");
    expect(summary).toContain("streaming with a subscription on Max");
    expect(summary).toContain("rent or buy digitally on Apple TV");
  });

  it("only emits aggregateRating in JSON-LD when real voteCount is positive", () => {
    const baseTitle: TitleDetail = {
      id: 693134,
      mediaType: "movie",
      title: "Dune: Part Two",
      posterPath: null,
      backdropPath: null,
      year: "2024",
      rating: 8.2,
      overview: "Epic sci-fi sequel.",
      tagline: null,
      runtimeMinutes: 167,
      seasonCount: null,
      episodeCount: null,
      genres: ["Science Fiction"],
      status: "Released",
      voteCount: null,
      availability: {
        region: "US",
        link: null,
        free: [],
        stream: [],
        rent: [],
        buy: [],
      },
    };

    const withoutVotes = buildTitleJsonLd(baseTitle);
    const entityWithout = withoutVotes["@graph"][0] as Record<string, unknown>;
    expect(entityWithout.aggregateRating).toBeUndefined();

    const withVotes = buildTitleJsonLd({ ...baseTitle, voteCount: 4321 });
    const entityWith = withVotes["@graph"][0] as Record<string, unknown>;
    expect(entityWith.aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 8.2,
      bestRating: 10,
      worstRating: 0,
      ratingCount: 4321,
    });
  });
});
