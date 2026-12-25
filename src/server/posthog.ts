import { PostHog } from "posthog-node";

let client: PostHog | null = null;
let hasWarned = false;

/**
 * Shared server-side PostHog client, or null when PostHog is not configured.
 * After capturing in a request, `await posthog.flush().catch(() => {})`.
 */
export function getPostHogClient(): PostHog | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

  if (!token || !host) {
    if (!hasWarned && process.env.NODE_ENV !== "production") {
      hasWarned = true;
      const missing = token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN";
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`
      );
    }
    return null;
  }

  client ??= new PostHog(token, {
    host,
    flushAt: 1,
    flushInterval: 0,
    requestTimeout: 2000,
    fetchRetryCount: 0,
    enableExceptionAutocapture: true,
  });

  return client;
}
