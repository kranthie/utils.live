import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// Exercise the same workflows with both additional engines.
export default defineConfig({
  ...base,
  testMatch: [
    "artwork",
    "compact-options",
    "css-designer",
    "feed-workspace",
    "field-reference",
    "unit-workspace",
    "unit-search",
    "tool-theme",
    "workspace",
    "guide-index",
    "home-search",
    "paired-editors",
    "report-preview",
    "json-explorer",
    "source-diagnostics",
    "regex-workspace",
    "editor-theme",
    "comparison",
    "date-time",
    "calendar-list",
    "identifier-results",
    "picture-workspace",
    "initial-layout",
    "large-results",
    "prime-workspace",
    "image-examples",
    "published-results",
    "reference-list",
    "startup-retry",
    "stylesheet-retry",
  ].map((name) => "**/" + name + ".spec.ts"),
  workers: 4,
  projects: [
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
