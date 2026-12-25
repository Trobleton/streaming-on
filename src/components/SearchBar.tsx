"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { SearchFilterType } from "@/shared/schemas";

const FILTER_OPTIONS: { value: SearchFilterType; label: string }[] = [
  { value: "all", label: "All" },
  { value: "movie", label: "Movies" },
  { value: "tv", label: "TV Shows" },
];

interface SearchBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  mediaFilter: SearchFilterType;
  onMediaFilterChange: (value: SearchFilterType) => void;
  onSubmit?: () => void;
  loading?: boolean;
  autoFocusEnd?: boolean;
  active?: boolean;
}

export function SearchBar({
  query,
  onQueryChange,
  mediaFilter,
  onMediaFilterChange,
  onSubmit,
  loading = false,
  autoFocusEnd = false,
  active = false,
}: SearchBarProps) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Preserve seamless typing when arriving on /search from /
  useEffect(() => {
    if (!autoFocusEnd || !inputRef.current) return;
    const el = inputRef.current;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, [autoFocusEnd]);

  // Keyboard shortcut: press "/" or Cmd/Ctrl+K to focus search
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (
        (e.key === "k" && (e.metaKey || e.ctrlKey)) ||
        (e.key === "/" && !isInput)
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  return (
    <form onSubmit={handleFormSubmit} className="mx-auto max-w-4xl">
      <div
        className={`flex flex-col gap-2 rounded-2xl border p-2 shadow-[0_8px_28px_rgba(0,0,0,0.35)] backdrop-blur-lg transition-[border-color,background-color,box-shadow] duration-200 sm:flex-row sm:items-center sm:gap-2 ${
          focused || active
            ? "border-[#38BDF8]/45 bg-white/[0.11] shadow-[0_8px_36px_rgba(56,189,248,0.16)]"
            : "border-white/[0.16] bg-white/[0.07] hover:border-white/[0.24] hover:bg-white/[0.09]"
        }`}
      >
        <div className="relative flex flex-1 items-center">
          <Search
            className={`pointer-events-none absolute left-3.5 h-5 w-5 transition-colors ${
              focused ? "text-[#38BDF8]" : "text-[#CBD5E1]"
            }`}
          />
          <input
            id="main-search-input"
            ref={inputRef}
            type="search"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search any movie or TV show..."
            aria-label="Search movies and TV shows"
            className="h-11 w-full bg-transparent pl-11 pr-14 text-base text-[#F1F5F9] placeholder:text-[#CBD5E1]/70 focus:outline-none"
          />

          <div className="absolute right-2 flex items-center gap-1.5">
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
            )}
            {query ? (
              <button
                type="button"
                onClick={() => onQueryChange("")}
                aria-label="Clear search"
                className="rounded-lg p-1 text-[#CBD5E1] transition-colors hover:bg-white/[0.12] hover:text-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="hidden rounded-md border border-white/[0.15] bg-black/25 px-1.5 py-0.5 text-[11px] font-medium text-[#CBD5E1] sm:inline-block">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Docked Frosted Media Filter Pills */}
        <div
          role="group"
          aria-label="Filter by media type"
          className="flex shrink-0 items-center justify-between gap-1 rounded-xl border border-white/[0.1] bg-black/25 p-1 sm:justify-start"
        >
          {FILTER_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onMediaFilterChange(option.value)}
              className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:flex-none ${
                mediaFilter === option.value
                  ? "bg-[#38BDF8] text-[#0B0F16] shadow-sm"
                  : "text-[#CBD5E1] hover:text-[#F1F5F9]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
