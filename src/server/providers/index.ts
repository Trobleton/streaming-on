import { DemoProvider } from "./demo";
import { TmdbProvider } from "./tmdb";
import type { StreamingProvider } from "./types";

let cachedProvider: StreamingProvider | null = null;
let cachedKeySignature: string | undefined;

export function getStreamingProvider(): StreamingProvider {
  const apiKey = process.env.TMDB_API_KEY?.trim() ?? "";

  if (cachedProvider && cachedKeySignature === apiKey) {
    return cachedProvider;
  }

  cachedKeySignature = apiKey;
  cachedProvider = apiKey ? new TmdbProvider(apiKey) : new DemoProvider();
  return cachedProvider;
}
