"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bookmark, Check, Eye, Film, Trash2, Tv } from "lucide-react";
import { getTmdbImageUrl } from "@/shared/schemas";
import { getTitlePath } from "@/shared/seo";
import { useWatchlist } from "@/components/PreferencesProvider";
import { TransitionLink } from "@/components/ViewTransitionProvider";

export default function WatchlistPage() {
  const { hydrated, watchlist, toggleWatched, removeFromWatchlist } =
    useWatchlist();
  const [tab, setTab] = useState<"unwatched" | "watched">("unwatched");

  const unwatched = watchlist.filter((item) => !item.watched);
  const watched = watchlist.filter((item) => item.watched);
  const activeItems = tab === "unwatched" ? unwatched : watched;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#253041] pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-3xl">
            Watchlist
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Stored locally in this browser. No account needed.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter watchlist"
          className="inline-flex rounded-lg border border-[#253041] bg-[#151B24] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "unwatched"}
            onClick={() => setTab("unwatched")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === "unwatched"
                ? "bg-[#38BDF8] text-[#0D1117]"
                : "text-[#94A3B8] hover:text-[#F1F5F9]"
            }`}
          >
            Unwatched ({hydrated ? unwatched.length : 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "watched"}
            onClick={() => setTab("watched")}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === "watched"
                ? "bg-[#38BDF8] text-[#0D1117]"
                : "text-[#94A3B8] hover:text-[#F1F5F9]"
            }`}
          >
            Watched ({hydrated ? watched.length : 0})
          </button>
        </div>
      </div>

      {!hydrated ? (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-xl border border-[#253041] bg-[#151B24]"
            />
          ))}
        </div>
      ) : activeItems.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-[#253041] bg-[#151B24] p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#253041] bg-[#0D1117] text-[#38BDF8]">
            <Bookmark className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[#F1F5F9]">
            {tab === "unwatched"
              ? "Your watchlist is empty"
              : "Nothing marked as watched yet"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#94A3B8]">
            {tab === "unwatched"
              ? "Save movies and shows from search or trending to track where to watch them."
              : "Mark titles watched from your list or any title page to keep your queue tidy."}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#0D1117] transition-opacity hover:opacity-90"
          >
            Browse trending titles
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeItems.map((item) => {
            const posterUrl = getTmdbImageUrl(item.posterPath, "w185");
            const href = getTitlePath(item.mediaType, item.id, item.title);
            const posterKey = `${item.mediaType}-${item.id}`;
            const instanceId = `watchlist:${posterKey}`;
            const preview = {
              title: item.title,
              mediaType: item.mediaType,
              posterPath: item.posterPath,
              year: item.year,
            };

            return (
              <div
                key={`${item.mediaType}-${item.id}`}
                className="flex gap-4 rounded-xl border border-[#253041] bg-[#151B24] p-3"
              >
                <TransitionLink
                  href={href}
                  posterKey={posterKey}
                  instanceId={instanceId}
                  preview={preview}
                  className="relative h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-[#253041] bg-[#0D1117]"
                >
                  {posterUrl ? (
                    <Image
                      src={posterUrl}
                      alt={item.title}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#94A3B8]">
                      {item.mediaType === "movie" ? (
                        <Film className="h-5 w-5 opacity-50" />
                      ) : (
                        <Tv className="h-5 w-5 opacity-50" />
                      )}
                    </div>
                  )}
                </TransitionLink>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <TransitionLink
                      href={href}
                      posterKey={posterKey}
                      instanceId={instanceId}
                      preview={preview}
                      className="line-clamp-2 text-sm font-semibold text-[#F1F5F9] hover:text-[#38BDF8]"
                    >
                      {item.title}
                    </TransitionLink>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      {item.mediaType === "movie" ? "Movie" : "TV"}
                      {item.year ? ` · ${item.year}` : ""}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleWatched(item.id, item.mediaType)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        item.watched
                          ? "border-[#34D399]/50 bg-[#34D399]/12 text-[#34D399]"
                          : "border-[#253041] bg-[#0D1117] text-[#F1F5F9] hover:border-[#38BDF8]"
                      }`}
                    >
                      {item.watched ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Watched
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Mark watched
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        removeFromWatchlist(item.id, item.mediaType)
                      }
                      aria-label={`Remove ${item.title} from watchlist`}
                      className="inline-flex items-center justify-center rounded-md border border-[#253041] bg-[#0D1117] p-1.5 text-[#94A3B8] transition-colors hover:border-red-500/40 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
