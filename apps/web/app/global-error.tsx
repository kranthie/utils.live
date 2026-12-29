"use client";

import { useEffect, useRef } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Global error boundary — renders when the root layout itself fails.
 *
 * IMPORTANT: This page renders its own <html>/<body> and CSS may NOT be loaded.
 * All styling MUST use inline styles, not Tailwind classes.
 */
export default function GlobalError({
  error,
  reset,
}: GlobalErrorProps): React.ReactElement {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
    // This boundary replaces the root layout, including NextThemesProvider.
    try {
      const theme = localStorage.getItem("utils.live:theme");
      if (theme === "light" || theme === "dark") {
        document.documentElement.style.colorScheme = theme;
      }
    } catch {
      // Native system colors still work when storage is unavailable.
    }
    if (process.env.NODE_ENV === "development")
      console.error("Global error:", error);
  }, [error]);

  return (
    <html lang="en" style={{ colorScheme: "light dark" }}>
      <body
        style={{
          margin: 0,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          backgroundColor: "Canvas",
          color: "CanvasText",
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <main
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            textAlign: "center",
            maxWidth: "480px",
            minWidth: 0,
            overflowWrap: "anywhere",
          }}
        >
          {/* Error Icon */}
          <div
            style={{
              marginBottom: "32px",
              width: "96px",
              height: "96px",
              borderRadius: "50%",
              backgroundColor: "rgba(239, 68, 68, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#ef4444"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </div>

          {/* Error Message */}
          <h1
            ref={title}
            tabIndex={-1}
            style={{
              fontSize: "24px",
              fontWeight: 700,
              margin: "0 0 16px 0",
            }}
          >
            Something went wrong
          </h1>
          <p
            style={{
              fontSize: "16px",
              color: "inherit",
              marginBottom: "32px",
              lineHeight: 1.5,
            }}
          >
            Try loading the page again or return to the tools directory.
          </p>

          {/* Error Details (in development) */}
          {process.env.NODE_ENV === "development" && error.message && (
            <div
              style={{
                marginBottom: "24px",
                maxWidth: "100%",
                overflow: "auto",
                borderRadius: "8px",
                backgroundColor: "ButtonFace",
                padding: "16px",
                textAlign: "left",
              }}
            >
              <code style={{ fontSize: "14px", color: "ButtonText" }}>
                {error.message}
              </code>
              {error.digest && (
                <p
                  style={{
                    marginTop: "8px",
                    fontSize: "12px",
                    color: "ButtonText",
                  }}
                >
                  Error ID: {error.digest}
                </p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              gap: "16px",
            }}
          >
            <button
              type="button"
              onClick={reset}
              style={{
                display: "inline-flex",
                alignItems: "center",
                borderRadius: "8px",
                backgroundColor: "#00695c",
                padding: "10px 20px",
                minHeight: "44px",
                boxSizing: "border-box",
                color: "#ffffff",
                border: "none",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="/en/tools"
              style={{
                display: "inline-flex",
                alignItems: "center",
                borderRadius: "8px",
                border: "1px solid currentColor",
                padding: "10px 20px",
                minHeight: "44px",
                boxSizing: "border-box",
                color: "CanvasText",
                textDecoration: "none",
                fontSize: "14px",
                fontWeight: 500,
              }}
            >
              Browse tools
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
