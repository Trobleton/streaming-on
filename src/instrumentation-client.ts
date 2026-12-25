import posthog from "posthog-js";
import { getCookieConsent } from "@/lib/cookie-consent";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

if (token && host) {
  const alreadyAccepted = getCookieConsent() === "accepted";

  posthog.init(token, {
    // Proxied to NEXT_PUBLIC_POSTHOG_HOST by the rewrites in next.config.ts
    api_host: "/ingest",
    ui_host: host.replace(".i.posthog.com", ".posthog.com"),
    // Hold analytics cookies and capture until the user accepts in the cookie banner
    opt_out_capturing_by_default: !alreadyAccepted,
    // Lets server code read the visitor's distinct and session ids on same-origin requests
    __add_tracing_headers: true,
    debug: process.env.NODE_ENV === "development",
    loaded: (ph) => {
      if (getCookieConsent() === "accepted") {
        ph.opt_in_capturing();
      }
    },
  });

  // posthog-js 1.170 has no option for uncaught error capture
  window.addEventListener("error", ({ error }) => {
    if (error instanceof Error) posthog.captureException(error);
  });
  window.addEventListener("unhandledrejection", ({ reason }) => {
    posthog.captureException(
      reason instanceof Error ? reason : new Error(String(reason))
    );
  });
} else if (process.env.NODE_ENV === "development") {
  const missing = token
    ? "NEXT_PUBLIC_POSTHOG_HOST"
    : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN";
  console.error(
    `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`
  );
}

// posthog-js 1.170 only captures the first $pageview, so client-side navigations are sent here
let lastPathname = window.location.pathname;

export function onRouterTransitionStart(url: string) {
  const next = new URL(url, window.location.origin);
  if (!token || !host || next.pathname === lastPathname) return;
  lastPathname = next.pathname;
  posthog.capture("$pageview", {
    $current_url: next.href,
    $pathname: next.pathname,
  });
}
