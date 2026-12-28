/** Identify missing application assets without treating tool errors as stale code. */
export function isAssetLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "ChunkLoadError") return true;
  const failure =
    /^(?:Failed to load chunk |Failed to fetch dynamically imported module: |error loading dynamically imported module: |Loading chunk [\w-]+ failed\.\s+\((?:error|missing|timeout): )/i;
  const match = failure.exec(error.message);
  return (
    !!match &&
    /^(?:https?:\/\/[^/]+)?\/_next\/static\//i.test(
      error.message.slice(match[0].length)
    )
  );
}
