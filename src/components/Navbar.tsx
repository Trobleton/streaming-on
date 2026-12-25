"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Check,
  ChevronDown,
  Globe,
  Play,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  POPULAR_SERVICES,
  SUPPORTED_REGIONS,
  type RegionCode,
} from "@/shared/schemas";
import {
  useRegion,
  useServices,
  useWatchlist,
} from "@/components/PreferencesProvider";
import { SpotlightCard } from "@/components/ui/SpotlightCard";

export function Navbar() {
  const pathname = usePathname();
  const { hydrated, watchlist } = useWatchlist();
  const { selectedServiceIds, toggleService, clearServices } = useServices();
  const { region, setRegion } = useRegion();

  const [servicesOpen, setServicesOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!servicesOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setServicesOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setServicesOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [servicesOpen]);

  // Prevent background page scroll on mobile when services sheet is open
  useEffect(() => {
    if (!servicesOpen) return;
    const isMobile = window.matchMedia("(max-width: 639px)").matches;
    if (!isMobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [servicesOpen]);

  const unwatchedCount = hydrated
    ? watchlist.filter((item) => !item.watched).length
    : 0;

  const activeServices = POPULAR_SERVICES.filter((s) =>
    selectedServiceIds.includes(s.id)
  );

  const isDiscover = pathname === "/";
  const isWatchlist = pathname === "/watchlist";

  return (
    <>
      <header className="relative z-40 mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Brand */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2 text-[#F1F5F9] sm:gap-2.5"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#38BDF8] to-[#0284C7] text-[#0D1117] shadow-[0_0_20px_-4px_rgba(56,189,248,0.7)] transition-transform duration-200 group-hover:scale-105">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          <span className="text-[15px] font-bold tracking-tight sm:text-base">
            Streaming On
          </span>
        </Link>

        {/* Center: Clean frameless nav links on desktop */}
        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          <Link
            href="/"
            className={`text-sm font-semibold transition-colors ${
              isDiscover
                ? "text-[#F1F5F9]"
                : "text-[#94A3B8] hover:text-[#F1F5F9]"
            }`}
          >
            Discover
          </Link>
          <Link
            href="/watchlist"
            className={`inline-flex items-center gap-1.5 text-sm font-semibold transition-colors ${
              isWatchlist
                ? "text-[#F1F5F9]"
                : "text-[#94A3B8] hover:text-[#F1F5F9]"
            }`}
          >
            <span>Watchlist</span>
            {unwatchedCount > 0 && (
              <span className="rounded-full bg-[#38BDF8] px-1.5 py-0.2 text-[11px] font-bold text-[#0D1117]">
                {unwatchedCount}
              </span>
            )}
          </Link>
        </nav>

        {/* Right: Watchlist (mobile), My Services, Region */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Mobile Watchlist link */}
          <Link
            href="/watchlist"
            aria-label="Watchlist"
            className={`relative inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold backdrop-blur-md transition-colors md:hidden ${
              isWatchlist
                ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]"
                : "border-white/[0.1] bg-white/[0.06] text-[#E2E8F0] hover:bg-white/[0.1]"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {unwatchedCount > 0 && (
              <span className="rounded-full bg-[#38BDF8] px-1.5 py-0.2 text-[11px] font-bold text-[#0D1117]">
                {unwatchedCount}
              </span>
            )}
          </Link>

          {/* My Services */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setServicesOpen((prev) => !prev)}
              aria-expanded={servicesOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold backdrop-blur-md transition-all sm:gap-2 sm:px-3 sm:text-sm ${
                hydrated && selectedServiceIds.length > 0
                  ? "border-[#34D399]/40 bg-[#34D399]/12 text-[#34D399] hover:border-[#34D399]/65 hover:bg-[#34D399]/18"
                  : "border-white/[0.1] bg-white/[0.06] text-[#E2E8F0] hover:border-white/[0.18] hover:bg-white/[0.1]"
              }`}
            >
              {hydrated && activeServices.length > 0 ? (
                <span className="flex -space-x-1">
                  {activeServices.slice(0, 3).map((s) => (
                    <span
                      key={s.id}
                      className="h-2.5 w-2.5 rounded-full ring-2 ring-[#0D1117]"
                      style={{ backgroundColor: s.accentColor }}
                    />
                  ))}
                </span>
              ) : (
                <SlidersHorizontal className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">My services</span>
              {hydrated && selectedServiceIds.length > 0 && (
                <span className="rounded-full bg-[#34D399] px-1.5 py-0.2 text-[11px] font-bold text-[#0D1117]">
                  {selectedServiceIds.length}
                </span>
              )}
            </button>

            {/* Desktop Popover */}
            {servicesOpen && (
              <div className="absolute right-0 mt-3 hidden w-96 sm:block">
                <SpotlightCard
                  spotlightColor="rgba(52, 211, 153, 0.12)"
                  className="rounded-2xl border border-white/[0.1] bg-[#121822]/95 p-4 shadow-2xl backdrop-blur-xl"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#F1F5F9]">
                        Your streaming services
                      </h2>
                      <p className="text-xs text-[#94A3B8]">
                        Saved locally. Matching titles are spotlighted across
                        the app.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setServicesOpen(false)}
                      aria-label="Close services picker"
                      className="rounded-lg p-1 text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F1F5F9]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {POPULAR_SERVICES.map((service) => {
                      const active = selectedServiceIds.includes(service.id);
                      return (
                        <button
                          key={service.id}
                          type="button"
                          onClick={() => toggleService(service.id)}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all ${
                            active
                              ? "border-[#34D399]/60 bg-[#34D399]/12 text-[#F1F5F9]"
                              : "border-white/[0.07] bg-[#0B0F16]/80 text-[#94A3B8] hover:border-[#38BDF8]/40 hover:text-[#F1F5F9]"
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: service.accentColor }}
                            />
                            <span className="truncate">
                              {service.shortName}
                            </span>
                          </span>
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {selectedServiceIds.length > 0 && (
                    <div className="mt-3 flex justify-end border-t border-white/[0.07] pt-3">
                      <button
                        type="button"
                        onClick={clearServices}
                        className="text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9]"
                      >
                        Clear selection
                      </button>
                    </div>
                  )}
                </SpotlightCard>
              </div>
            )}
          </div>

          {/* Region selector */}
          <label className="relative inline-flex items-center">
            <span className="sr-only">Region</span>
            <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#CBD5E1]" />
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value as RegionCode)}
              aria-label="Select streaming region"
              className="h-9 cursor-pointer appearance-none rounded-xl border border-white/[0.1] bg-white/[0.06] pl-8 pr-7 text-xs font-semibold text-[#E2E8F0] backdrop-blur-md transition-colors hover:border-white/[0.18] hover:bg-white/[0.1] sm:text-sm"
            >
              {SUPPORTED_REGIONS.map((r) => (
                <option key={r.code} value={r.code} className="bg-[#121822]">
                  {r.code}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#CBD5E1]" />
          </label>
        </div>
      </header>

      {/* Mobile Bottom Sheet for My Services */}
      {servicesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/65 backdrop-blur-sm sm:hidden"
          onClick={() => setServicesOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Your streaming services"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl border-t border-white/[0.12] bg-[#121822] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/[0.2]" />

            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#F1F5F9]">
                  Your streaming services
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Tap the subscriptions you pay for to highlight matching
                  titles.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setServicesOpen(false)}
                aria-label="Close services sheet"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-[#CBD5E1]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid max-h-[52vh] grid-cols-2 gap-2.5 overflow-y-auto pb-2">
              {POPULAR_SERVICES.map((service) => {
                const active = selectedServiceIds.includes(service.id);
                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => toggleService(service.id)}
                    className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-all ${
                      active
                        ? "border-[#34D399]/65 bg-[#34D399]/15 text-[#F1F5F9]"
                        : "border-white/[0.08] bg-[#0B0F16] text-[#CBD5E1]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: service.accentColor }}
                      />
                      <span className="truncate">{service.shortName}</span>
                    </span>
                    {active && (
                      <Check className="h-4 w-4 shrink-0 text-[#34D399]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
              {selectedServiceIds.length > 0 ? (
                <button
                  type="button"
                  onClick={clearServices}
                  className="px-2 py-2 text-sm font-medium text-[#94A3B8]"
                >
                  Clear all
                </button>
              ) : (
                <span className="text-xs text-[#94A3B8]">
                  Saved locally on this device
                </span>
              )}
              <button
                type="button"
                onClick={() => setServicesOpen(false)}
                className="rounded-xl bg-[#38BDF8] px-6 py-2.5 text-sm font-semibold text-[#0B0F16]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
