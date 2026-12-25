import {
  POPULAR_SERVICES,
  type HomeSection,
  type RegionCode,
  type SearchFilterType,
  type TitleDetail,
  type TitleSummary,
  type TrendingWindow,
  type WatchProvider,
} from "@/shared/schemas";
import type { StreamingProvider, TitleLookup } from "./types";

const byId = new Map<number, WatchProvider>(
  POPULAR_SERVICES.map((s) => [
    s.id,
    { id: s.id, name: s.name, logoPath: s.logoPath },
  ])
);

const STORE_APPLE: WatchProvider = {
  id: 2,
  name: "Apple TV",
  logoPath: "/9ghgSC0MA082EL6HLCW3GalykFD.jpg",
};
const STORE_AMAZON: WatchProvider = {
  id: 10,
  name: "Amazon Video",
  logoPath: "/seGSXajazLMCKGB5hnRCidtjay1.jpg",
};
const STORE_GOOGLE: WatchProvider = {
  id: 3,
  name: "Google Play Movies",
  logoPath: "/8z7rC8uIDaTM91X0ZfkRf04ydj2.jpg",
};

function providers(...ids: number[]): WatchProvider[] {
  return ids
    .map((id) => byId.get(id))
    .filter((p): p is WatchProvider => Boolean(p));
}

const DEMO_CATALOG: Omit<TitleDetail, "availability">[] = [
  {
    id: 693134,
    mediaType: "movie",
    title: "Dune: Part Two",
    posterPath: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
    backdropPath: "/xOMo8BRK7PfcJv9JCnx7s5hj0PX.jpg",
    year: "2024",
    rating: 8.2,
    overview:
      "Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a path of revenge against the conspirators who destroyed his family.",
    tagline: "Long live the fighters.",
    runtimeMinutes: 167,
    seasonCount: null,
    episodeCount: null,
    genres: ["Science Fiction", "Adventure"],
    status: "Released",
    streamProviderIds: [1899, 8],
  },
  {
    id: 95396,
    mediaType: "tv",
    title: "Severance",
    posterPath: "/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg",
    backdropPath: "/ixgFmf1X59PUasa2xWzUDKJcohL.jpg",
    year: "2022",
    rating: 8.4,
    overview:
      "Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.",
    tagline: "There's more to work than life.",
    runtimeMinutes: 50,
    seasonCount: 2,
    episodeCount: 19,
    genres: ["Drama", "Mystery", "Sci-Fi & Fantasy"],
    status: "Returning Series",
    streamProviderIds: [350],
  },
  {
    id: 136315,
    mediaType: "tv",
    title: "The Bear",
    posterPath: "/sHFlbKS3WLqMnp9t2ghADIJFnuQ.jpg",
    backdropPath: "/56v2KjBlU4XaOv9rVYEQypROD7P.jpg",
    year: "2022",
    rating: 8.3,
    overview:
      "Carmy, a young fine-dining chef, comes home to Chicago to run his family sandwich shop. As he fights to transform the shop and himself, he works alongside a rough-around-the-edges crew.",
    tagline: "Every second counts.",
    runtimeMinutes: 35,
    seasonCount: 4,
    episodeCount: 38,
    genres: ["Drama", "Comedy"],
    status: "Returning Series",
    streamProviderIds: [15, 337],
  },
  {
    id: 872585,
    mediaType: "movie",
    title: "Oppenheimer",
    posterPath: "/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg",
    backdropPath: "/fm6KqXpk3M2HVveHwCrBSSBaO0V.jpg",
    year: "2023",
    rating: 8.1,
    overview:
      "The story of J. Robert Oppenheimer's role in the development of the atomic bomb during World War II.",
    tagline: "The world forever changes.",
    runtimeMinutes: 181,
    seasonCount: null,
    episodeCount: null,
    genres: ["Drama", "History"],
    status: "Released",
    streamProviderIds: [386, 9],
  },
  {
    id: 126308,
    mediaType: "tv",
    title: "Shōgun",
    posterPath: "/7O4iVfOMQmdCSxhOg1WnzG1AgYT.jpg",
    backdropPath: "/5zmiBoMzeeVdQ62no55JOJMY498.jpg",
    year: "2024",
    rating: 8.5,
    overview:
      "In Japan in the year 1600, at the dawn of a century-defining civil war, Lord Yoshii Toranaga is fighting for his life as his enemies on the Council of Regents unite against him.",
    tagline: "An epic saga of war, passion, and power.",
    runtimeMinutes: 60,
    seasonCount: 1,
    episodeCount: 10,
    genres: ["Drama", "War & Politics"],
    status: "Returning Series",
    streamProviderIds: [15, 337],
  },
  {
    id: 569094,
    mediaType: "movie",
    title: "Spider-Man: Across the Spider-Verse",
    posterPath: "/8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg",
    backdropPath: "/4HodYYKEIsGOdinkGi2Ucz6X9i0.jpg",
    year: "2023",
    rating: 8.4,
    overview:
      "After reuniting with Gwen Stacy, Brooklyn's full-time, friendly neighborhood Spider-Man is catapulted across the Multiverse, where he encounters the Spider Society.",
    tagline: "It's how you wear the mask that matters.",
    runtimeMinutes: 140,
    seasonCount: null,
    episodeCount: null,
    genres: ["Animation", "Action", "Adventure"],
    status: "Released",
    streamProviderIds: [8],
  },
  {
    id: 106379,
    mediaType: "tv",
    title: "Fallout",
    posterPath: "/AnsSKR9LuK0T9bAOcPVA3PUvyWj.jpg",
    backdropPath: "/4d0tMAk49gqbVwgvtQjCriBwyb8.jpg",
    year: "2024",
    rating: 8.3,
    overview:
      "The story of haves and have-nots in a world in which there's almost nothing left to have. 200 years after the apocalypse, the gentle denizens of luxury fallout shelters are forced to return to the irradiated hellscape.",
    tagline: "The end of the world is just the beginning.",
    runtimeMinutes: 58,
    seasonCount: 2,
    episodeCount: 16,
    genres: ["Sci-Fi & Fantasy", "Action & Adventure", "Drama"],
    status: "Returning Series",
    streamProviderIds: [9],
  },
  {
    id: 545611,
    mediaType: "movie",
    title: "Everything Everywhere All at Once",
    posterPath: "/w3LxiVYdWWRvEVdn5RYq6jIqkb1.jpg",
    backdropPath: "/fIwiFha3WPu5nHkBePA4GzplP3R.jpg",
    year: "2022",
    rating: 7.8,
    overview:
      "An aging Chinese immigrant is swept up in an insane adventure, where she alone can save what's important to her by connecting with the lives she could have led in other universes.",
    tagline: "The universe is so much bigger than you realize.",
    runtimeMinutes: 140,
    seasonCount: null,
    episodeCount: null,
    genres: ["Action", "Adventure", "Science Fiction"],
    status: "Released",
    streamProviderIds: [531, 1899],
  },
  {
    id: 100088,
    mediaType: "tv",
    title: "The Last of Us",
    posterPath: "/uKvVjHNqB5VmOrdxqAt2F7J78ED.jpg",
    backdropPath: "/uDgy6hyPd82kOHh6I95FLtLnj6p.jpg",
    year: "2023",
    rating: 8.6,
    overview:
      "Twenty years after modern civilization has been destroyed, Joel, a hardened survivor, is hired to smuggle Ellie, a 14-year-old girl, out of an oppressive quarantine zone.",
    tagline: "When you're lost in the darkness, look for the light.",
    runtimeMinutes: 59,
    seasonCount: 2,
    episodeCount: 16,
    genres: ["Drama", "Sci-Fi & Fantasy"],
    status: "Returning Series",
    streamProviderIds: [1899],
  },
  {
    id: 209867,
    mediaType: "tv",
    title: "Frieren: Beyond Journey's End",
    posterPath: "/dqZENchTd7lp5zht7BdlqM7RBhD.jpg",
    backdropPath: "/2rmK7mnchw9Xr3XdiTFSxTTLXqv.jpg",
    year: "2023",
    rating: 8.8,
    overview:
      "After a ten-year quest to defeat the Demon King, the elf mage Frieren begins a new journey to understand humanity and the fleeting nature of time.",
    tagline: "The adventure is over, but life goes on.",
    runtimeMinutes: 24,
    seasonCount: 2,
    episodeCount: 28,
    genres: ["Animation", "Sci-Fi & Fantasy", "Drama"],
    status: "Returning Series",
    streamProviderIds: [283, 8],
  },
  {
    id: 157336,
    mediaType: "movie",
    title: "Interstellar",
    posterPath: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdropPath: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    year: "2014",
    rating: 8.4,
    overview:
      "The adventures of a group of explorers who make use of a newly discovered wormhole to surpass the limitations on human space travel and conquer the vast distances involved in an interstellar voyage.",
    tagline: "Mankind was born on Earth. It was never meant to die here.",
    runtimeMinutes: 169,
    seasonCount: null,
    episodeCount: null,
    genres: ["Adventure", "Drama", "Science Fiction"],
    status: "Released",
    streamProviderIds: [531, 9],
  },
  {
    id: 496243,
    mediaType: "movie",
    title: "Parasite",
    posterPath: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
    backdropPath: "/TU9NIjwzjoKPwQHoHshkFcQUCG.jpg",
    year: "2019",
    rating: 8.5,
    overview:
      "All unemployed, Ki-taek's family takes peculiar interest in the wealthy and glamorous Parks for their livelihood until they get entangled in an unexpected incident.",
    tagline: "Act like you own the place.",
    runtimeMinutes: 133,
    seasonCount: null,
    episodeCount: null,
    genres: ["Comedy", "Thriller", "Drama"],
    status: "Released",
    streamProviderIds: [15, 73],
  },
];

function toSummary(item: Omit<TitleDetail, "availability">): TitleSummary {
  return {
    id: item.id,
    mediaType: item.mediaType,
    title: item.title,
    posterPath: item.posterPath,
    backdropPath: item.backdropPath,
    year: item.year,
    rating: item.rating,
    overview: item.overview,
    streamProviderIds: item.streamProviderIds,
  };
}

export class DemoProvider implements StreamingProvider {
  readonly name = "demo" as const;

  async search(params: {
    query: string;
    type: SearchFilterType;
    region: RegionCode;
  }): Promise<TitleSummary[]> {
    const q = params.query.trim().toLowerCase();
    return DEMO_CATALOG.filter((item) => {
      if (params.type !== "all" && item.mediaType !== params.type) {
        return false;
      }
      return (
        item.title.toLowerCase().includes(q) ||
        item.overview.toLowerCase().includes(q) ||
        item.genres.some((g) => g.toLowerCase().includes(q))
      );
    }).map(toSummary);
  }

  async trending(params: {
    type: SearchFilterType;
    window: TrendingWindow;
    region: RegionCode;
  }): Promise<TitleSummary[]> {
    const filtered = DEMO_CATALOG.filter(
      (item) => params.type === "all" || item.mediaType === params.type
    );
    const ordered =
      params.window === "week" ? [...filtered].reverse() : filtered;
    return ordered.map(toSummary);
  }

  async getHomeFeed(params: {
    type: SearchFilterType;
    region: RegionCode;
    providerIds: number[];
  }): Promise<{
    featured: TitleSummary | null;
    featuredList: TitleSummary[];
    sections: HomeSection[];
  }> {
    const pool = DEMO_CATALOG.filter(
      (item) => params.type === "all" || item.mediaType === params.type
    ).map(toSummary);

    const featuredList = pool
      .filter((item) => Boolean(item.backdropPath))
      .slice(0, 5);
    const featured = featuredList[0] ?? pool[0] ?? null;
    const sections: HomeSection[] = [];

    if (pool.length > 0) {
      sections.push({
        id: "trending",
        title: "Trending today",
        subtitle: "Most searched movies and shows right now",
        items: pool,
      });
    }

    if (params.providerIds.length > 0) {
      const matching = pool.filter((item) =>
        item.streamProviderIds?.some((id) => params.providerIds.includes(id))
      );
      if (matching.length > 0) {
        sections.push({
          id: "on_your_services",
          title: "Streaming on your services",
          subtitle: `Included right now on your selected services in ${params.region}`,
          accent: "services",
          items: matching,
        });
      }
    }

    if (params.type === "all" || params.type === "movie") {
      const movies = DEMO_CATALOG.filter((i) => i.mediaType === "movie").map(
        toSummary
      );
      if (movies.length > 0) {
        sections.push({
          id: "popular_movies",
          title: "Popular movies",
          subtitle: "What viewers are watching most this week",
          items: movies,
        });
      }
    }

    if (params.type === "all" || params.type === "tv") {
      const shows = DEMO_CATALOG.filter((i) => i.mediaType === "tv").map(
        toSummary
      );
      if (shows.length > 0) {
        sections.push({
          id: "airing_tv",
          title: "TV shows with new episodes",
          subtitle: "Currently airing and returning series",
          items: shows,
        });
      }
    }

    const topRated = [...pool].sort(
      (a, b) => (b.rating ?? 0) - (a.rating ?? 0)
    );
    if (topRated.length > 0) {
      sections.push({
        id: "top_rated",
        title: "Critically acclaimed",
        subtitle: "Highest-rated picks worth your evening",
        items: topRated,
      });
    }

    return { featured, featuredList, sections };
  }

  async getAvailability(params: TitleLookup) {
    return (await this.getTitleDetail(params))?.availability ?? null;
  }

  async getTitleDetail(params: TitleLookup): Promise<TitleDetail | null> {
    const found = DEMO_CATALOG.find(
      (item) => item.id === params.id && item.mediaType === params.type
    );
    if (!found) return null;

    const stream = providers(...(found.streamProviderIds ?? []))
      .filter((p) => p.id !== 73)
      .map((p) => ({ ...p, accessType: "subscription" as const }));
    const free = found.streamProviderIds?.includes(73)
      ? providers(73).map((p) => ({ ...p, accessType: "ads" as const }))
      : [];
    const rent =
      found.mediaType === "movie"
        ? [STORE_APPLE, STORE_AMAZON, STORE_GOOGLE].map((p) => ({
            ...p,
            accessType: "rent" as const,
          }))
        : [];
    const buy = [STORE_APPLE, STORE_AMAZON, STORE_GOOGLE].map((p) => ({
      ...p,
      accessType: "buy" as const,
    }));

    const recommendations = DEMO_CATALOG.filter(
      (item) => !(item.id === found.id && item.mediaType === found.mediaType)
    )
      .slice(0, 8)
      .map(toSummary);

    return {
      ...found,
      trailerKey: null,
      recommendations,
      availability: {
        region: params.region,
        link: `https://www.themoviedb.org/${found.mediaType}/${found.id}/watch`,
        stream,
        free,
        rent,
        buy,
      },
    };
  }
}
