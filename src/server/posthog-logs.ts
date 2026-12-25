import { SeverityNumber } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { after } from "next/server";
import { getPostHogClient } from "./posthog";

let provider: LoggerProvider | null = null;

// Private provider, not registered globally: only lines sent through
// logToPostHog reach PostHog Logs.
function getLoggerProvider(): LoggerProvider | null {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

  if (!token || !host) {
    getPostHogClient(); // warns once outside production
    return null;
  }

  provider ??= new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": "streaming-on" }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host.replace(/\/+$/, "")}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          timeoutMillis: 2000,
        }),
      }),
    ],
  });

  return provider;
}

/** Sends one log line to PostHog Logs. Never throws and never delays the response. */
export function logToPostHog(
  level: "INFO" | "WARN" | "ERROR",
  body: string,
  attributes: Record<string, string | number | boolean>
): void {
  try {
    const current = getLoggerProvider();
    if (!current) return;

    current.getLogger("streaming-on").emit({
      severityNumber: SeverityNumber[level],
      severityText: level,
      body,
      attributes,
    });

    // Serverless functions can freeze before the batch is sent
    after(() => current.forceFlush().catch(() => {}));
  } catch {
    // Logging must not break the request
  }
}
