import {
  getTmdbImageUrl,
  SUPPORTED_REGIONS,
  type MediaType,
  type TitleDetail,
  type WatchAvailability,
} from "./schemas";

/**
 * Base site URL used for canonical links, Open Graph tags, sitemap.xml, and JSON-LD.
 * Set NEXT_PUBLIC_SITE_URL in production (e.g. https://streamingon.com).
 */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    return raw.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

/**
 * Turns a title string into a clean URL slug (e.g. "Dune: Part Two" -> "dune-part-two").
 */
export function slugifyTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * Builds a canonical SEO-friendly path like /movie/693134-dune-part-two.
 */
export function getTitlePath(
  mediaType: MediaType,
  id: number,
  title?: string
): string {
  const slug = title ? slugifyTitle(title) : "";
  return slug ? `/${mediaType}/${id}-${slug}` : `/${mediaType}/${id}`;
}

/**
 * Extracts the leading numeric TMDB ID from either "693134" or "693134-dune-part-two".
 */
export function parseTitleIdParam(param: string): number | null {
  const match = /^(\d+)(?:-|$)/.exec(param.trim());
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function formatProviderList(names: string[], max = 4): string {
  const unique = Array.from(new Set(names));
  if (unique.length === 0) return "";
  const shown = unique.slice(0, max);
  const extra = unique.length - shown.length;
  if (extra > 0) {
    return `${shown.join(", ")}, and ${extra} more`;
  }
  if (shown.length === 1) return shown[0];
  if (shown.length === 2) return `${shown[0]} and ${shown[1]}`;
  return `${shown.slice(0, -1).join(", ")}, and ${shown[shown.length - 1]}`;
}

export function getRegionLabel(code: string): string {
  return (
    SUPPORTED_REGIONS.find((r) => r.code === code)?.label ?? code
  );
}

/**
 * Generates a concise, plain-English availability summary that both users
 * and AI answer engines can read or quote directly.
 */
export function buildAvailabilitySummary(
  titleName: string,
  year: string | null,
  availability: WatchAvailability
): string {
  const regionName = getRegionLabel(availability.region);
  const label = year ? `${titleName} (${year})` : titleName;

  const freeNames = availability.free.map((p) => p.name);
  const streamNames = availability.stream.map((p) => p.name);
  const rentNames = availability.rent.map((p) => p.name);
  const buyNames = availability.buy.map((p) => p.name);

  const clauses: string[] = [];

  if (freeNames.length > 0) {
    clauses.push(`free to watch on ${formatProviderList(freeNames)}`);
  }
  if (streamNames.length > 0) {
    clauses.push(
      `streaming with a subscription on ${formatProviderList(streamNames)}`
    );
  }
  if (rentNames.length > 0 && buyNames.length > 0) {
    const combinedPaid = formatProviderList([...rentNames, ...buyNames]);
    clauses.push(`available to rent or buy digitally on ${combinedPaid}`);
  } else if (rentNames.length > 0) {
    clauses.push(`available to rent on ${formatProviderList(rentNames)}`);
  } else if (buyNames.length > 0) {
    clauses.push(`available to buy on ${formatProviderList(buyNames)}`);
  }

  if (clauses.length === 0) {
    return `Streaming, rental, and purchase offers for ${label} are not currently listed in ${regionName}.`;
  }

  if (clauses.length === 1) {
    return `In ${regionName}, ${label} is ${clauses[0]}.`;
  }

  const last = clauses[clauses.length - 1];
  const rest = clauses.slice(0, -1).join("; ");
  return `In ${regionName}, ${label} is ${rest}, and ${last}.`;
}

/**
 * Builds Schema.org JSON-LD graph for the home page (WebSite + SearchAction).
 */
export function buildWebsiteJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Streaming On",
    url: siteUrl,
    description:
      "Fast, privacy-first streaming availability search across movies and TV shows. Check where to stream, rent, or buy without creating an account.",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * Builds Schema.org JSON-LD graph for a movie or TV detail page:
 * Movie/TVSeries + BreadcrumbList + FAQPage.
 */
export function buildTitleJsonLd(title: TitleDetail) {
  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}${getTitlePath(
    title.mediaType,
    title.id,
    title.title
  )}`;
  const imageUrl =
    getTmdbImageUrl(title.backdropPath, "w1280") ??
    getTmdbImageUrl(title.posterPath, "w500");

  const regionName = getRegionLabel(title.availability.region);
  const summary = buildAvailabilitySummary(
    title.title,
    title.year,
    title.availability
  );

  const freeNames = title.availability.free.map((p) => p.name);
  const streamNames = title.availability.stream.map((p) => p.name);
  const paidNames = Array.from(
    new Set([
      ...title.availability.rent.map((p) => p.name),
      ...title.availability.buy.map((p) => p.name),
    ])
  );

  const watchActions = [
    ...title.availability.free,
    ...title.availability.stream,
  ].map((provider) => ({
    "@type": "WatchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: provider.url || title.availability.link || canonicalUrl,
      actionPlatform: [
        "http://schema.org/DesktopWebPlatform",
        "http://schema.org/MobileWebPlatform",
      ],
    },
    expectsAcceptanceOf: {
      "@type": "Offer",
      category:
        provider.accessType === "free" || provider.accessType === "ads"
          ? "free"
          : "subscription",
      seller: {
        "@type": "Organization",
        name: provider.name,
      },
    },
  }));

  const entity: Record<string, unknown> = {
    "@type": title.mediaType === "movie" ? "Movie" : "TVSeries",
    "@id": `${canonicalUrl}#title`,
    name: title.title,
    url: canonicalUrl,
    description: title.overview || summary,
    ...(imageUrl ? { image: imageUrl } : {}),
    ...(title.year ? { datePublished: title.year } : {}),
    ...(title.genres.length > 0 ? { genre: title.genres } : {}),
    ...(title.mediaType === "movie" && title.runtimeMinutes
      ? { duration: `PT${title.runtimeMinutes}M` }
      : {}),
    ...(title.mediaType === "tv" && title.seasonCount
      ? { numberOfSeasons: title.seasonCount }
      : {}),
    ...(title.rating !== null &&
    typeof title.voteCount === "number" &&
    title.voteCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: title.rating,
            bestRating: 10,
            worstRating: 0,
            ratingCount: title.voteCount,
          },
        }
      : {}),
    ...(watchActions.length > 0 ? { potentialAction: watchActions } : {}),
  };

  const breadcrumb = {
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: siteUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: title.mediaType === "movie" ? "Movies" : "TV Shows",
        item: `${siteUrl}/?type=${title.mediaType}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: title.title,
        item: canonicalUrl,
      },
    ],
  };

  const faq = {
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `Where can I watch ${title.title}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: summary,
        },
      },
      {
        "@type": "Question",
        name: `Is ${title.title} free to stream in ${regionName}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text:
            freeNames.length > 0
              ? `Yes. In ${regionName}, ${title.title} is currently free to watch on ${formatProviderList(freeNames)}.`
              : streamNames.length > 0
                ? `${title.title} is not currently listed for free in ${regionName}, but it is included with a subscription on ${formatProviderList(streamNames)}.`
                : `${title.title} is not currently listed as free to stream in ${regionName}.`,
        },
      },
      {
        "@type": "Question",
        name: `Can I rent or buy ${title.title} digitally?`,
        acceptedAnswer: {
          "@type": "Answer",
          text:
            paidNames.length > 0
              ? `Yes. In ${regionName}, ${title.title} is available to rent or buy digitally on ${formatProviderList(paidNames)}.`
              : `Digital rental or purchase offers for ${title.title} are not currently listed in ${regionName}.`,
        },
      },
    ],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [entity, breadcrumb, faq],
  };
}
