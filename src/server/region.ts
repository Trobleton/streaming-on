import { cookies, headers } from "next/headers";
import { RegionCodeSchema, type RegionCode } from "@/shared/schemas";

export const REGION_COOKIE_NAME = "streaming_on_region";

const DEFAULT_REGION: RegionCode = (() => {
  const parsed = RegionCodeSchema.safeParse(
    process.env.NEXT_PUBLIC_DEFAULT_REGION ?? "US"
  );
  return parsed.success ? parsed.data : "US";
})();

/**
 * Resolves the visitor's preferred region on the server without flashing US data:
 * 1. Explicit `streaming_on_region` cookie set by the region picker
 * 2. Vercel Edge geo header (`x-vercel-ip-country`) if it's a supported region
 * 3. Configured default (`NEXT_PUBLIC_DEFAULT_REGION` or "US")
 */
export async function getServerRegion(): Promise<RegionCode> {
  try {
    const cookieStore = await cookies();
    const fromCookie = cookieStore.get(REGION_COOKIE_NAME)?.value;
    if (fromCookie) {
      const parsed = RegionCodeSchema.safeParse(fromCookie.toUpperCase());
      if (parsed.success) return parsed.data;
    }

    const headerStore = await headers();
    const fromGeo = headerStore.get("x-vercel-ip-country");
    if (fromGeo) {
      const parsed = RegionCodeSchema.safeParse(fromGeo.toUpperCase());
      if (parsed.success) return parsed.data;
    }
  } catch {
    // Fallback cleanly during static generation where request headers/cookies are absent
  }

  return DEFAULT_REGION;
}
