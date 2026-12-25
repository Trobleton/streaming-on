"use client";

import { useEffect, useState } from "react";
import { Cookie, X } from "lucide-react";
import posthog from "posthog-js";
import {
  getCookieConsent,
  OPEN_COOKIE_BANNER_EVENT,
  setCookieConsent,
} from "@/lib/cookie-consent";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Only show automatically if the user hasn't made a choice yet
    if (getCookieConsent() === null) {
      const timer = setTimeout(() => setVisible(true), 450);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const handleOpen = () => setVisible(true);
    window.addEventListener(OPEN_COOKIE_BANNER_EVENT, handleOpen);
    return () =>
      window.removeEventListener(OPEN_COOKIE_BANNER_EVENT, handleOpen);
  }, []);

  if (!visible) return null;

  const handleAccept = () => {
    setCookieConsent("accepted");
    if (posthog.__loaded) {
      posthog.opt_in_capturing();
      posthog.capture("$pageview", {
        $current_url: window.location.href,
        $pathname: window.location.pathname,
      });
    }
    setVisible(false);
  };

  const handleDecline = () => {
    setCookieConsent("declined");
    if (posthog.__loaded) {
      posthog.opt_out_capturing();
    }
    setVisible(false);
  };

  return (
    <aside
      role="dialog"
      aria-label="Cookie preferences"
      className="animate-content-fade fixed inset-x-4 bottom-4 z-50 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[376px]"
    >
      <div className="rounded-2xl border border-white/[0.12] bg-[#131922]/96 p-4 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.85)] sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#38BDF8]/12 text-[#38BDF8]">
              <Cookie className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-semibold text-[#F1F5F9]">
              Privacy &amp; cookies
            </h2>
          </div>

          <button
            type="button"
            onClick={handleDecline}
            aria-label="Dismiss and decline analytics cookies"
            className="rounded-lg p-1 text-[#94A3B8] transition-colors hover:bg-white/[0.06] hover:text-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#94A3B8]">
          We use analytics cookies to see which streaming services and features
          are most helpful. Your watchlist and region always stay locally on
          your device.
        </p>

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleAccept}
            className="flex-1 rounded-xl bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F16] transition-colors hover:bg-[#7DD3FC]"
          >
            Accept cookies
          </button>
          <button
            type="button"
            onClick={handleDecline}
            className="flex-1 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-semibold text-[#E2E8F0] transition-colors hover:border-white/[0.22] hover:bg-white/[0.08]"
          >
            Decline
          </button>
        </div>
      </div>
    </aside>
  );
}
