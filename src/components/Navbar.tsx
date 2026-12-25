"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import {
  Bookmark,
  ChevronDown,
  Globe,
  Play,
  SlidersHorizontal,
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
import { ServicesDrawer } from "@/components/ServicesDrawer";

export function Navbar() {
  const pathname = usePathname();
  const { hydrated, watchlist } = useWatchlist();
  const { selectedServiceIds } = useServices();
  const { region, setRegion } = useRegion();

  const [servicesOpen, setServicesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollYRef.current;

      setScrolled(y > 24);

      if (y < 64) {
        setHidden(false);
      } else if (delta > 8) {
        setHidden(true);
      } else if (delta < -8) {
        setHidden(false);
      }

      lastScrollYRef.current = y;
    };

    lastScrollYRef.current = window.scrollY;
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isHidden = hidden && !servicesOpen;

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
      <div
        className={`sticky top-0 z-40 w-full transition-transform duration-300 ease-out will-change-transform ${
          isHidden ? "-translate-y-full" : "translate-y-0"
        }`}
      >
        {/* Borderless cinema gradient scrim that dissolves smoothly into the page when scrolled */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0D1117] via-[#0D1117]/80 to-transparent transition-opacity duration-300 ${
            scrolled ? "opacity-100" : "opacity-0"
          }`}
        />

        <header className="relative mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        {/* Left: Brand (icon-only on mobile for breathing room) */}
        <Link
          href="/"
          aria-label="Streaming On"
          className="group flex shrink-0 items-center gap-2 text-[#F1F5F9] sm:gap-2.5"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#38BDF8] to-[#0284C7] text-[#0D1117] shadow-[0_0_20px_-4px_rgba(56,189,248,0.7)] transition-transform duration-200 group-hover:scale-105">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          <span className="hidden whitespace-nowrap text-base font-bold tracking-tight sm:inline">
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

        {/* Right: Watchlist (mobile), My Services drawer trigger, Region */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Mobile Watchlist link */}
          <Link
            href="/watchlist"
            aria-label="Watchlist"
            className={`relative inline-flex h-8 items-center gap-1 rounded-xl border px-2 text-xs font-semibold backdrop-blur-md transition-colors sm:h-9 sm:gap-1.5 sm:px-2.5 md:hidden ${
              isWatchlist
                ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]"
                : "border-white/[0.1] bg-white/[0.06] text-[#E2E8F0] hover:bg-white/[0.1]"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {unwatchedCount > 0 && (
              <span className="rounded-full bg-[#38BDF8] px-1.5 py-0.2 text-[10px] font-bold text-[#0D1117] sm:text-[11px]">
                {unwatchedCount}
              </span>
            )}
          </Link>

          {/* My Services Vaul Drawer Trigger */}
          <button
            type="button"
            onClick={() => setServicesOpen(true)}
            aria-expanded={servicesOpen}
            aria-label="My streaming services"
            className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2 text-xs font-semibold backdrop-blur-md transition-all sm:h-9 sm:gap-2 sm:px-3 sm:text-sm ${
              hydrated && selectedServiceIds.length > 0
                ? "border-[#34D399]/40 bg-[#34D399]/12 text-[#34D399] hover:border-[#34D399]/65 hover:bg-[#34D399]/18"
                : "border-white/[0.1] bg-white/[0.06] text-[#E2E8F0] hover:border-white/[0.18] hover:bg-white/[0.1]"
            }`}
          >
            {hydrated && activeServices.length > 0 ? (
              <>
                <SlidersHorizontal className="h-3.5 w-3.5 sm:hidden" />
                <span className="hidden -space-x-1 sm:flex">
                  {activeServices.slice(0, 3).map((s) => (
                    <span
                      key={s.id}
                      className="h-2.5 w-2.5 rounded-full ring-2 ring-[#0D1117]"
                      style={{ backgroundColor: s.accentColor }}
                    />
                  ))}
                </span>
              </>
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">My services</span>
            {hydrated && selectedServiceIds.length > 0 && (
              <span className="rounded-full bg-[#34D399] px-1.5 py-0.2 text-[10px] font-bold text-[#0D1117] sm:text-[11px]">
                {selectedServiceIds.length}
              </span>
            )}
          </button>

          {/* Region selector */}
          <label className="relative inline-flex items-center">
            <span className="sr-only">Region</span>
            <Globe className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-[#CBD5E1] sm:left-2.5" />
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value as RegionCode)}
              aria-label="Select streaming region"
              className="h-8 cursor-pointer appearance-none rounded-xl border border-white/[0.1] bg-white/[0.06] pl-6.5 pr-5.5 text-xs font-semibold text-[#E2E8F0] backdrop-blur-md transition-colors hover:border-white/[0.18] hover:bg-white/[0.1] sm:h-9 sm:pl-8 sm:pr-7 sm:text-sm"
            >
              {SUPPORTED_REGIONS.map((r) => (
                <option key={r.code} value={r.code} className="bg-[#121822]">
                  {r.code}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-[#CBD5E1] sm:right-2" />
          </label>

          {/* Clerk Auth Controls */}
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button
                type="button"
                className="inline-flex h-8 items-center whitespace-nowrap rounded-xl border border-white/[0.1] bg-white/[0.06] px-2.5 text-xs font-semibold text-[#E2E8F0] backdrop-blur-md transition-colors hover:border-white/[0.2] hover:bg-white/[0.1] sm:h-9 sm:px-3 sm:text-sm"
              >
                Sign in
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button
                type="button"
                className="hidden h-9 items-center whitespace-nowrap rounded-xl bg-[#38BDF8] px-3 text-xs font-semibold text-[#0B0F16] transition-colors hover:bg-[#7DD3FC] sm:inline-flex sm:text-sm"
              >
                Sign up
              </button>
            </SignUpButton>
          </Show>
          <Show when="signed-in">
            <div className="flex h-8 items-center sm:h-9 sm:pl-1">
              <UserButton />
            </div>
          </Show>
        </div>
        </header>
      </div>

      <ServicesDrawer open={servicesOpen} onOpenChange={setServicesOpen} />
    </>
  );
}
