const path = require("path");
const createNextIntlPlugin = require("next-intl/plugin");
const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  poweredByHeader: false,
  transpilePackages: ["@utils-live/tools"],
  images: {
    unoptimized: true,
  },
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production"
        ? { exclude: ["error", "warn"] }
        : false,
  },
  // `root` pins the workspace root so Turbopack doesn't walk up into a parent
  // worktree's pnpm-workspace.yaml (happens when this repo is checked out
  // under `.claude/worktrees/*`).
  turbopack: {
    root: path.resolve(__dirname, "../.."),
  },
  experimental: {
    globalNotFound: true,
    optimizePackageImports: [
      "lucide-react",
      "date-fns",
      "chart.js",
      "highlight.js",
      "react-markdown",
      "mermaid",
      "framer-motion",
    ],
  },
};

module.exports = withNextIntl(nextConfig);
