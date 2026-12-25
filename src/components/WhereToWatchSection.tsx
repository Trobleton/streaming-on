"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import posthog from "posthog-js";
import {
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Play,
} from "lucide-react";
import {
  getProviderWatchUrl,
  getTmdbImageUrl,
  type MediaType,
  type ProviderAccessType,
  type WatchAvailability,
  type WatchProvider,
} from "@/shared/schemas";
import { buildAvailabilitySummary } from "@/shared/seo";

interface WhereToWatchSectionProps {
  titleId: number;
  mediaType: MediaType;
  titleName: string;
  titleYear: string | null;
  regionLabel: string;
  availability: WatchAvailability;
  selectedServiceIds: number[];
  refreshingRegion: boolean;
}

interface MergedProvider {
  key: string;
  provider: WatchProvider;
  offers: ProviderAccessType[];
  isUserService: boolean;
  hasFree: boolean;
  hasSubscription: boolean;
  hasPaid: boolean;
}

type FilterTab = "all" | "free" | "subscription" | "paid";

const OFFER_ORDER: Record<ProviderAccessType, number> = {
  free: 0,
  ads: 1,
  subscription: 2,
  rent: 3,
  buy: 4,
};

/**
 * Normalizes closely coupled storefront/subscription IDs (e.g. Amazon Prime Video + Amazon Video)
 * so the same platform isn't duplicated across subscription and rent/buy rows.
 */
function getCanonicalGroupKey(provider: WatchProvider): string {
  if (provider.id === 9 || provider.id === 10 || provider.id === 119) {
    return "amazon";
  }
  return String(provider.id);
}

function getOfferPill(
  offer: ProviderAccessType,
  isUserService: boolean
): { label: string; className: string } {
  switch (offer) {
    case "free":
      return {
        label: "Free",
        className: "bg-[#34D399]/18 text-[#34D399]",
      };
    case "ads":
      return {
        label: "Free w/ ads",
        className: "bg-[#34D399]/15 text-[#34D399]",
      };
    case "subscription":
      return isUserService
        ? {
            label: "Included",
            className: "bg-[#34D399]/20 text-[#34D399]",
          }
        : {
            label: "Subscription",
            className: "bg-[#38BDF8]/12 text-[#38BDF8]",
          };
    case "rent":
      return {
        label: "Rent",
        className: "bg-[#FBBF24]/15 text-[#FBBF24]",
      };
    case "buy":
      return {
        label: "Buy",
        className: "bg-[#FBBF24]/15 text-[#FBBF24]",
      };
  }
}

function mergeAvailabilityProviders(
  availability: WatchAvailability,
  selectedServiceIds: number[]
): MergedProvider[] {
  const map = new Map<string, MergedProvider>();

  const add = (list: WatchProvider[], fallbackOffer: ProviderAccessType) => {
    for (const p of list) {
      const offer = p.accessType ?? fallbackOffer;
      const key = getCanonicalGroupKey(p);
      const isSelected =
        (offer === "subscription" || offer === "free" || offer === "ads") &&
        selectedServiceIds.includes(p.id);

      const existing = map.get(key);
      if (existing) {
        if (!existing.offers.includes(offer)) {
          existing.offers.push(offer);
        }
        if (isSelected) {
          existing.isUserService = true;
        }
        // Prefer the subscription brand name/logo (e.g. Amazon Prime Video over Amazon Video)
        if (offer === "subscription" && existing.provider.id === 10) {
          existing.provider = p;
        }
        if (!existing.provider.url && p.url) {
          existing.provider = { ...existing.provider, url: p.url };
        }
      } else {
        map.set(key, {
          key,
          provider: p,
          offers: [offer],
          isUserService: isSelected,
          hasFree: false,
          hasSubscription: false,
          hasPaid: false,
        });
      }
    }
  };

  add(availability.free, "free");
  add(availability.stream, "subscription");
  add(availability.rent, "rent");
  add(availability.buy, "buy");

  const merged = Array.from(map.values()).map((entry) => {
    const sortedOffers = [...entry.offers].sort(
      (a, b) => OFFER_ORDER[a] - OFFER_ORDER[b]
    );
    return {
      ...entry,
      offers: sortedOffers,
      hasFree: sortedOffers.includes("free") || sortedOffers.includes("ads"),
      hasSubscription: sortedOffers.includes("subscription"),
      hasPaid: sortedOffers.includes("rent") || sortedOffers.includes("buy"),
    };
  });

  // Sort by best value first: Your Services -> Free -> Subscription -> Rent/Buy
  merged.sort((a, b) => {
    const rank = (m: MergedProvider) => {
      if (m.isUserService) return 0;
      if (m.hasFree) return 1;
      if (m.hasSubscription) return 2;
      return 3;
    };
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return a.provider.name.localeCompare(b.provider.name);
  });

  return merged;
}

export function WhereToWatchSection({
  titleId,
  mediaType,
  titleName,
  titleYear,
  regionLabel,
  availability,
  selectedServiceIds,
  refreshingRegion,
}: WhereToWatchSectionProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  const summarySentence = useMemo(
    () => buildAvailabilitySummary(titleName, titleYear, availability),
    [availability, titleName, titleYear]
  );

  const mergedProviders = useMemo(
    () => mergeAvailabilityProviders(availability, selectedServiceIds),
    [availability, selectedServiceIds]
  );

  const userServiceMatches = useMemo(
    () => mergedProviders.filter((m) => m.isUserService),
    [mergedProviders]
  );

  const otherProviders = useMemo(
    () =>
      userServiceMatches.length > 0
        ? mergedProviders.filter((m) => !m.isUserService)
        : mergedProviders,
    [mergedProviders, userServiceMatches.length]
  );

  const counts = useMemo(
    () => ({
      all: otherProviders.length,
      free: otherProviders.filter((m) => m.hasFree).length,
      subscription: otherProviders.filter((m) => m.hasSubscription).length,
      paid: otherProviders.filter((m) => m.hasPaid).length,
    }),
    [otherProviders]
  );

  const availableTabs = useMemo(() => {
    const tabs: { id: FilterTab; label: string; count: number }[] = [
      { id: "all", label: "All", count: counts.all },
    ];
    if (counts.free > 0) {
      tabs.push({ id: "free", label: "Free", count: counts.free });
    }
    if (counts.subscription > 0) {
      tabs.push({
        id: "subscription",
        label: "Subscription",
        count: counts.subscription,
      });
    }
    if (counts.paid > 0) {
      tabs.push({ id: "paid", label: "Rent / Buy", count: counts.paid });
    }
    return tabs;
  }, [counts]);

  const effectiveTab: FilterTab = availableTabs.some((t) => t.id === activeTab)
    ? activeTab
    : "all";

  const filteredProviders = useMemo(() => {
    if (effectiveTab === "all") return otherProviders;
    if (effectiveTab === "free") return otherProviders.filter((m) => m.hasFree);
    if (effectiveTab === "subscription") {
      return otherProviders.filter((m) => m.hasSubscription);
    }
    return otherProviders.filter((m) => m.hasPaid);
  }, [effectiveTab, otherProviders]);

  const titleProperties = {
    title_id: titleId,
    media_type: mediaType,
    title: titleName,
    region: availability.region,
  };

  const trackProviderClick = (entry: MergedProvider) => {
    posthog.capture("watch_provider_clicked", {
      ...titleProperties,
      provider_id: entry.provider.id,
      provider: entry.provider.name,
      offer_types: entry.offers,
      is_user_service: entry.isUserService,
    });
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-[#253041] bg-[#151B24] p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253041] pb-5">
          <div>
            <h2 className="text-xl font-bold text-[#F1F5F9]">
              Where to watch in {regionLabel}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#CBD5E1]">
              {summarySentence}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {refreshingRegion && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38BDF8]" />
                Updating region
              </span>
            )}
            {availability.link && (
              <a
                href={availability.link}
                target="_blank"
                rel="noreferrer"
                onClick={() =>
                  posthog.capture("all_offers_link_clicked", titleProperties)
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253041] bg-[#0D1117] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] transition-colors hover:border-[#38BDF8]"
              >
                All offers on TMDB
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {mergedProviders.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#253041] bg-[#0D1117] p-6 text-sm text-[#94A3B8]">
            No streaming, rental, or purchase offers listed for {regionLabel}{" "}
            right now. Try switching the region selector in the header.
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-7">
            {/* Spotlight: Included on Your Services */}
            {userServiceMatches.length > 0 ? (
              <div className="rounded-xl border border-[#34D399]/40 bg-[#34D399]/[0.07] p-4 sm:p-5">
                <div className="mb-3.5 flex items-center gap-2 text-sm font-semibold text-[#34D399]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Ready to watch on your services</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {userServiceMatches.map((entry) => {
                    const logoUrl = getTmdbImageUrl(
                      entry.provider.logoPath,
                      "w185"
                    );
                    const watchUrl = getProviderWatchUrl(
                      entry.provider,
                      titleName,
                      availability.link
                    );
                    const subtitle = entry.hasFree
                      ? entry.offers.includes("free")
                        ? "Free on your service"
                        : "Free with ads on your service"
                      : "Included with your subscription";

                    const inner = (
                      <>
                        <div className="flex min-w-0 items-center gap-3">
                          {logoUrl ? (
                            <Image
                              src={logoUrl}
                              alt={entry.provider.name}
                              width={40}
                              height={40}
                              className="shrink-0 rounded-lg"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1C2432] text-sm font-bold text-[#F1F5F9]">
                              {entry.provider.name.slice(0, 1)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#F1F5F9]">
                              {entry.provider.name}
                            </p>
                            <p className="truncate text-xs text-[#34D399]">
                              {subtitle}
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#34D399] px-3 py-1.5 text-xs font-semibold text-[#0D1117] transition-opacity group-hover:opacity-90">
                          <Play className="h-3 w-3 fill-current" />
                          Watch
                        </span>
                      </>
                    );

                    const cardClasses =
                      "group flex items-center justify-between gap-3 rounded-xl border border-[#34D399]/35 bg-[#0D1117]/85 p-3 transition-colors hover:border-[#34D399]";

                    return watchUrl ? (
                      <a
                        key={entry.key}
                        href={watchUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => trackProviderClick(entry)}
                        className={cardClasses}
                      >
                        {inner}
                      </a>
                    ) : (
                      <div key={entry.key} className={cardClasses}>
                        {inner}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : selectedServiceIds.length > 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl border border-[#253041] bg-[#0D1117] px-4 py-3 text-xs text-[#94A3B8]">
                <Info className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <span>
                  Not included with your selected services in {regionLabel}.
                  Other options are listed below.
                </span>
              </div>
            ) : null}

            {/* Unified Provider Grid */}
            {otherProviders.length > 0 && (
              <div>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[#F1F5F9]">
                    {userServiceMatches.length > 0
                      ? "Other ways to watch"
                      : "All ways to watch"}
                  </h3>

                  {availableTabs.length > 2 && (
                    <div
                      role="tablist"
                      aria-label="Filter watch options"
                      className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-lg border border-[#253041] bg-[#0D1117] p-1"
                    >
                      {availableTabs.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={effectiveTab === tab.id}
                          onClick={() => {
                            if (tab.id !== effectiveTab) {
                              posthog.capture("watch_options_filtered", {
                                ...titleProperties,
                                filter: tab.id,
                              });
                            }
                            setActiveTab(tab.id);
                          }}
                          className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                            effectiveTab === tab.id
                              ? "bg-[#1C2432] text-[#F1F5F9]"
                              : "text-[#94A3B8] hover:text-[#F1F5F9]"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProviders.map((entry) => {
                    const logoUrl = getTmdbImageUrl(
                      entry.provider.logoPath,
                      "w185"
                    );
                    const watchUrl = getProviderWatchUrl(
                      entry.provider,
                      titleName,
                      availability.link
                    );

                    const cardClass = `group flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                      entry.hasFree
                        ? "border-[#34D399]/35 bg-[#0D1117] hover:border-[#34D399]"
                        : "border-[#253041] bg-[#0D1117] hover:border-[#38BDF8]/60 hover:bg-[#1C2432]/60"
                    }`;

                    const content = (
                      <>
                        <div className="flex min-w-0 items-center gap-3">
                          {logoUrl ? (
                            <Image
                              src={logoUrl}
                              alt={entry.provider.name}
                              width={36}
                              height={36}
                              className="shrink-0 rounded-lg"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1C2432] text-xs font-bold text-[#F1F5F9]">
                              {entry.provider.name.slice(0, 1)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#F1F5F9]">
                              {entry.provider.name}
                            </p>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {entry.offers.map((offer) => {
                                const pill = getOfferPill(
                                  offer,
                                  entry.isUserService
                                );
                                return (
                                  <span
                                    key={offer}
                                    className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${pill.className}`}
                                  >
                                    {pill.label}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {watchUrl && (
                          <ExternalLink className="h-4 w-4 shrink-0 text-[#94A3B8] transition-colors group-hover:text-[#F1F5F9]" />
                        )}
                      </>
                    );

                    return watchUrl ? (
                      <a
                        key={entry.key}
                        href={watchUrl}
                        target="_blank"
                        rel="noreferrer"
                        title={`Open ${titleName} on ${entry.provider.name}`}
                        onClick={() => trackProviderClick(entry)}
                        className={cardClass}
                      >
                        {content}
                      </a>
                    ) : (
                      <div key={entry.key} className={cardClass}>
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <p className="mt-6 border-t border-[#253041] pt-4 text-xs text-[#94A3B8]">
          Watch provider availability data is provided by JustWatch via TMDB.
        </p>
      </div>
    </section>
  );
}
