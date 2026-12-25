import type { Instrumentation } from "next";

export async function register() {
  // Starting the client at boot turns on uncaught exception and rejection capture
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getPostHogClient } = await import("@/server/posthog");
    getPostHogClient();
  }
}

/** Errors Next.js catches while rendering or handling a request on the server. */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { getPostHogClient } = await import("@/server/posthog");
  const distinctId = request.headers["x-posthog-distinct-id"];
  const sessionId = request.headers["x-posthog-session-id"];

  await getPostHogClient()
    ?.captureExceptionImmediate(error, {
      distinctId: typeof distinctId === "string" ? distinctId : undefined,
      properties: {
        $session_id: typeof sessionId === "string" ? sessionId : undefined,
        route_path: context.routePath,
        route_type: context.routeType,
      },
    })
    .catch(() => {});
};
