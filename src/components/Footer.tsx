"use client";

import { openCookiePreferences } from "@/lib/cookie-consent";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[#253041] bg-[#0D1117]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-[#94A3B8] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p>
            Streaming On stores your watchlist, services, and region locally on
            this device. No account required.
          </p>
          <button
            type="button"
            onClick={openCookiePreferences}
            className="text-[#CBD5E1] underline decoration-[#253041] underline-offset-4 transition-colors hover:text-[#F1F5F9] hover:decoration-[#38BDF8]"
          >
            Cookie preferences
          </button>
        </div>
        <p className="sm:text-right">
          Metadata from{" "}
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noreferrer"
            className="text-[#F1F5F9] underline decoration-[#253041] underline-offset-4 hover:decoration-[#38BDF8]"
          >
            TMDB
          </a>
          . Streaming availability data powered by{" "}
          <a
            href="https://www.justwatch.com/"
            target="_blank"
            rel="noreferrer"
            className="text-[#F1F5F9] underline decoration-[#253041] underline-offset-4 hover:decoration-[#38BDF8]"
          >
            JustWatch
          </a>
          . This product uses the TMDB API but is not endorsed or certified by
          TMDB.
        </p>
      </div>
    </footer>
  );
}
