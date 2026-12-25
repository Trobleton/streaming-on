import type {
  HomeSection,
  MediaType,
  RegionCode,
  SearchFilterType,
  TitleDetail,
  TitleSummary,
  TrendingWindow,
  WatchAvailability,
} from "@/shared/schemas";

export interface TitleLookup {
  type: MediaType;
  id: number;
  region: RegionCode;
}

export interface StreamingProvider {
  readonly name: "tmdb" | "demo";

  search(params: {
    query: string;
    type: SearchFilterType;
    region: RegionCode;
  }): Promise<TitleSummary[]>;

  trending(params: {
    type: SearchFilterType;
    window: TrendingWindow;
    region: RegionCode;
  }): Promise<TitleSummary[]>;

  getHomeFeed(params: {
    type: SearchFilterType;
    region: RegionCode;
    providerIds: number[];
  }): Promise<{
    featured: TitleSummary | null;
    featuredList: TitleSummary[];
    sections: HomeSection[];
  }>;

  getAvailability(params: TitleLookup): Promise<WatchAvailability | null>;
  getTitleDetail(params: TitleLookup): Promise<TitleDetail | null>;
}
