import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["cjs", "esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: true,
  minify: false,
  treeshake: true,
  onSuccess: "node scripts/search-metadata.mjs",
});
