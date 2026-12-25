"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Check, X } from "lucide-react";
import { Drawer } from "vaul";
import { getTmdbImageUrl, POPULAR_SERVICES } from "@/shared/schemas";
import { useServices } from "@/components/PreferencesProvider";
import { trackEvent } from "@/lib/analytics";

interface ServicesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function sameSelection(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort((x, y) => x - y);
  const sortedB = [...b].sort((x, y) => x - y);
  return sortedA.every((val, idx) => val === sortedB[idx]);
}

export function ServicesDrawer({ open, onOpenChange }: ServicesDrawerProps) {
  const { selectedServiceIds, setServices } = useServices();
  const [draftIds, setDraftIds] = useState<number[]>(selectedServiceIds);

  // Sync draft state whenever the drawer opens
  useEffect(() => {
    if (open) {
      setDraftIds(selectedServiceIds);
    }
  }, [open, selectedServiceIds]);

  const toggleDraft = (serviceId: number) => {
    setDraftIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  // Commit selection only when the drawer closes (via Done, backdrop tap, swipe, or Escape)
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !sameSelection(draftIds, selectedServiceIds)) {
      setServices(draftIds);
      const serviceNames = POPULAR_SERVICES.filter((s) =>
        draftIds.includes(s.id)
      ).map((s) => s.shortName);
      trackEvent("services_saved", {
        service_count: draftIds.length,
        service_names: serviceNames,
        source: "drawer",
      });
    }
    onOpenChange(nextOpen);
  };

  const count = draftIds.length;

  return (
    <Drawer.Root open={open} onOpenChange={handleOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Drawer.Content
          style={{ contain: "layout style" }}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-xl flex-col rounded-t-3xl border border-b-0 border-white/[0.12] bg-[#121822] px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl outline-none will-change-transform sm:px-6"
        >
          {/* Drag Handle */}
          <div className="mx-auto mb-4 h-1.5 w-11 shrink-0 rounded-full bg-white/[0.2]" />

          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <Drawer.Title className="text-lg font-bold tracking-tight text-[#F1F5F9]">
                Your streaming services
              </Drawer.Title>
              <Drawer.Description className="mt-0.5 text-xs text-[#94A3B8] sm:text-sm">
                Tap the apps you subscribe to. Results update once you close
                this drawer.
              </Drawer.Description>
            </div>

            <Drawer.Close asChild>
              <button
                type="button"
                aria-label="Close services drawer"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[#94A3B8] transition-colors hover:bg-white/[0.12] hover:text-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </Drawer.Close>
          </div>

          {/* Visual App-Icon Tile Grid */}
          <div className="mt-6 grid max-h-[55vh] grid-cols-3 gap-3 overflow-y-auto px-0.5 py-1 sm:grid-cols-5">
            {POPULAR_SERVICES.map((service) => {
              const active = draftIds.includes(service.id);
              const logoUrl = getTmdbImageUrl(service.logoPath, "w185");

              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => toggleDraft(service.id)}
                  aria-pressed={active}
                  className="group flex flex-col items-center gap-2 rounded-2xl p-2 text-center transition-transform duration-150 active:scale-95"
                >
                  <div
                    className={`relative h-14 w-14 overflow-visible rounded-2xl transition-opacity duration-150 ${
                      active
                        ? "opacity-100 ring-2 ring-[#34D399] ring-offset-2 ring-offset-[#121822]"
                        : "opacity-70 ring-1 ring-white/[0.1] group-hover:opacity-100 group-hover:ring-white/[0.25]"
                    }`}
                  >
                    <div className="relative h-full w-full overflow-hidden rounded-2xl bg-[#0B0F16]">
                      {logoUrl ? (
                        <Image
                          src={logoUrl}
                          alt={service.name}
                          width={56}
                          height={56}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span
                          className="flex h-full w-full items-center justify-center text-sm font-bold text-white"
                          style={{ backgroundColor: service.accentColor }}
                        >
                          {service.shortName.slice(0, 2)}
                        </span>
                      )}
                    </div>

                    {/* Floating checkmark badge */}
                    <span
                      className={`absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#34D399] text-[#0B0F16] transition-[transform,opacity] duration-150 ${
                        active ? "scale-100 opacity-100" : "scale-50 opacity-0"
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  </div>

                  <span
                    className={`line-clamp-1 text-xs font-medium transition-colors ${
                      active
                        ? "text-[#F1F5F9]"
                        : "text-[#94A3B8] group-hover:text-[#E2E8F0]"
                    }`}
                  >
                    {service.shortName}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#94A3B8]">
                {count === 0
                  ? "Saved locally on this device"
                  : `${count} ${count === 1 ? "service" : "services"} selected`}
              </span>
              {count > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftIds([])}
                  className="text-xs font-medium text-[#94A3B8] underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#F1F5F9]"
                >
                  Clear all
                </button>
              )}
            </div>

            <Drawer.Close asChild>
              <button
                type="button"
                className="rounded-xl bg-[#38BDF8] px-5 py-2 text-sm font-semibold text-[#0B0F16] transition-colors hover:bg-[#7DD3FC]"
              >
                Done
              </button>
            </Drawer.Close>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
