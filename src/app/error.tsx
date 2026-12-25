"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import posthog from "posthog-js";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    posthog.captureException(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-[#151B24] text-[#FBBF24]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#F1F5F9]">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-[#94A3B8]">
        We hit an unexpected issue loading this page. Try again or head back to
        Discover.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => startTransition(() => {
            router.refresh();
            reset();
          })}
          className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#0B0F16] transition-colors hover:bg-[#7DD3FC]"
        >
          <RotateCcw className="h-4 w-4" />
          Try again
        </button>
        <Link
          href="/"
          className="rounded-xl border border-white/[0.12] bg-[#151B24] px-4 py-2.5 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-white/[0.25]"
        >
          Back to Discover
        </Link>
      </div>
    </div>
  );
}
