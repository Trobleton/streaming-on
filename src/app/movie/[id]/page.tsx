import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TitleDetailClient } from "@/components/TitleDetailClient";
import { getCachedTitleDetail } from "@/server/queries";
import { getServerRegion } from "@/server/region";
import { getTmdbImageUrl } from "@/shared/schemas";
import {
  buildAvailabilitySummary,
  buildTitleJsonLd,
  getTitlePath,
  parseTitleIdParam,
} from "@/shared/seo";

export const revalidate = 86400;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numericId = parseTitleIdParam(id);
  if (!numericId) return { title: "Movie not found" };

  const region = await getServerRegion();
  const { title } = await getCachedTitleDetail("movie", numericId, region);
  if (!title) return { title: "Movie not found" };

  const yearPart = title.year ? ` (${title.year})` : "";
  const pageTitle = `Where to Watch ${title.title}${yearPart} — Stream, Rent, or Buy`;
  const description = buildAvailabilitySummary(
    title.title,
    title.year,
    title.availability
  );
  const canonicalPath = getTitlePath("movie", title.id, title.title);
  const ogImage =
    getTmdbImageUrl(title.backdropPath, "w1280") ??
    getTmdbImageUrl(title.posterPath, "w500");

  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "video.movie",
      title: `${pageTitle} | Streaming On`,
      description,
      url: canonicalPath,
      ...(ogImage ? { images: [{ url: ogImage, alt: title.title }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${pageTitle} | Streaming On`,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = parseTitleIdParam(id);
  if (!numericId) {
    notFound();
  }

  const region = await getServerRegion();
  const { title, source } = await getCachedTitleDetail(
    "movie",
    numericId,
    region
  );

  if (!title) {
    notFound();
  }

  const jsonLd = buildTitleJsonLd(title);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <TitleDetailClient initialTitle={title} initialSource={source} />
    </>
  );
}
