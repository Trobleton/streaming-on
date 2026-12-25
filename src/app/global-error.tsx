"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    posthog.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0D1117",
          color: "#F1F5F9",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: "420px",
            width: "100%",
            textAlign: "center",
            backgroundColor: "#151B24",
            border: "1px solid #253041",
            borderRadius: "16px",
            padding: "32px 24px",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 700 }}>
            Something went wrong
          </h1>
          <p
            style={{
              marginTop: "10px",
              fontSize: "14px",
              lineHeight: 1.5,
              color: "#94A3B8",
            }}
          >
            Streaming On ran into an unexpected error. You can retry or reload
            the home page.
          </p>
          <div
            style={{
              marginTop: "24px",
              display: "flex",
              gap: "10px",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={reset}
              style={{
                backgroundColor: "#38BDF8",
                color: "#0B0F16",
                border: "none",
                borderRadius: "10px",
                padding: "10px 18px",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="/"
              style={{
                backgroundColor: "#0D1117",
                color: "#F1F5F9",
                border: "1px solid #253041",
                borderRadius: "10px",
                padding: "10px 18px",
                fontSize: "14px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Back to Discover
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
