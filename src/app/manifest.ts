import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Streaming On",
    short_name: "Streaming On",
    description:
      "Fast, privacy-first streaming availability search across movies and TV shows.",
    start_url: "/",
    display: "standalone",
    background_color: "#0D1117",
    theme_color: "#0D1117",
  };
}
