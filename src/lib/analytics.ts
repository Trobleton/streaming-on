"use client";

import posthog from "posthog-js";
import type {
  MediaType,
  ProviderAccessType,
  RegionCode,
  SearchFilterType,
} from "@/shared/schemas";

export type AnalyticsEventMap = {
  search_performed: {
    media_filter: SearchFilterType;
    region: RegionCode;
    query_length: number;
    result_count: number;
  };
  watch_provider_clicked: {
    provider_id: number;
    provider_name: string;
    access_types: ProviderAccessType[];
    is_user_service: boolean;
    region: string;
    title_name: string;
  };
  services_saved: {
    service_count: number;
    service_names: string[];
    source: "drawer" | "onboarding";
  };
  watchlist_updated: {
    action: "add" | "remove" | "mark_watched" | "mark_unwatched";
    media_type: MediaType;
    title_id: number;
  };
  region_changed: {
    from_region: RegionCode;
    to_region: RegionCode;
  };
};

let initialized = false;

export function initAnalytics(): boolean {
  if (typeof window === "undefined") return false;
  if (initialized) return true;

  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  if (!key) return false;

  const host = (
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com"
  ).replace(/\/+$/, "");

  const uiHost = host.includes("eu.")
    ? "https://eu.posthog.com"
    : "https://us.posthog.com";

  posthog.init(key, {
    api_host: "/ingest",
    ui_host: uiHost,
    persistence: "memory",
    person_profiles: "never",
    capture_pageview: false,
    capture_pageleave: true,
    autocapture: false,
  });

  initialized = true;
  return true;
}

export function trackPageView(url: string) {
  if (!initialized) return;
  posthog.capture("$pageview", { $current_url: url });
}

export function trackEvent<E extends keyof AnalyticsEventMap>(
  event: E,
  properties: AnalyticsEventMap[E]
) {
  if (!initialized) return;
  posthog.capture(event, properties);
}
