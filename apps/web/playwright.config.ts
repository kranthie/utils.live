import { defineConfig, devices } from "@playwright/test";
import { checkAgent } from "../../scripts/check-traffic";

export function checkDevice(
  name: "Desktop Chrome" | "Desktop Firefox" | "Desktop Safari"
): (typeof devices)["Desktop Chrome"] {
  const device = devices[name];
  return { ...device, userAgent: `${device.userAgent} ${checkAgent}` };
}

const testExport = process.env.PLAYWRIGHT_STATIC_EXPORT === "1";
const baseURL =
  process.env.PLAYWRIGHT_BASE_URL ??
  (testExport ? "http://127.0.0.1:4100" : "http://localhost:4000");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: checkDevice("Desktop Chrome"),
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: testExport ? "python3 e2e/serve-export.py" : "pnpm dev",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
      },
});
