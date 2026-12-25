import type { Metadata } from "next";
import { SearchClient } from "@/components/SearchClient";
import { getStreamingProvider } from "@/server/providers";
import { getServerRegion } from "@/server/region";
import {
  SearchFilterTypeSchema,
  type SearchFilterType,
  type TitleSummary,
} from "@/shared/schemas";

interface SearchPageProps {
  searchParams: Promise<{ q?: string; type?: string }>;
}

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const { q } = await searchParams;
  const trimmed = (q ?? "").trim();

  return {
    title: trimmed ? `Search: "${trimmed}"` : "Search Movies & TV Shows",
    description: trimmed
      ? `Find where "${trimmed}" is streaming, free to watch, or available to rent and buy.`
      : "Search movies and TV shows across streaming services.",
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q, type } = await searchParams;
  const query = (q ?? "").trim();
  const parsedType = SearchFilterTypeSchema.safeParse(type ?? "all");
  const filterType: SearchFilterType = parsedType.success
    ? parsedType.data
    : "all";

  const region = await getServerRegion();
  const provider = getStreamingProvider();
  let initialResults: TitleSummary[] = [];

  if (query.length >= 2) {
    try {
      initialResults = await provider.search({
        query,
        type: filterType,
        region,
      });
    } catch {
      initialResults = [];
    }
  }

  return (
    <SearchClient
      initialQuery={query}
      initialType={filterType}
      initialResults={initialResults}
      initialSource={provider.name}
      initialRegion={region}
    />
  );
}
