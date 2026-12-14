export const sriAlgorithms = ["sha256", "sha384", "sha512"] as const;
type Algorithm = (typeof sriAlgorithms)[number];
export type SriDigests = Record<Algorithm, string>;

export async function computeSriDigests(
  bytes: BufferSource
): Promise<SriDigests> {
  async function digest(algorithm: Algorithm): Promise<string> {
    const result = await crypto.subtle.digest(
      "SHA-" + algorithm.slice(3),
      bytes
    );
    return (
      algorithm + "-" + btoa(String.fromCharCode(...new Uint8Array(result)))
    );
  }
  const [sha256, sha384, sha512] = await Promise.all([
    digest("sha256"),
    digest("sha384"),
    digest("sha512"),
  ]);
  return { sha256, sha384, sha512 };
}

export function verifySriDigests(
  metadata: string,
  actual: SriDigests
):
  | { status: "match" | "mismatch"; algorithm: Algorithm }
  | { status: "invalid" } {
  const source = metadata.trim();
  const attribute = /^integrity\s*=\s*(["'])([\s\S]*)\1$/i.exec(source);
  const value = attribute?.[2] ?? source;
  // Accept an attribute value or a complete quoted attribute. Parsing part of a
  // pasted HTML tag could discard the strongest digest and incorrectly verify it.
  if (/["'<>]/.test(value)) return { status: "invalid" };
  const tokens = value
    .split(/[\t\n\f\r ]+/)
    .map((token) => token.split("?", 1)[0]!);
  // SRI uses only the strongest supported algorithm present. Multiple digests
  // of that strength are alternatives. Unsupported algorithms cannot verify a file.
  for (const algorithm of ["sha512", "sha384", "sha256"] as const) {
    const candidates = tokens.filter(
      (token) => token === algorithm || token.startsWith(algorithm + "-")
    );
    if (candidates.length === 0) continue;
    let hasDigest = false;
    for (const token of candidates) {
      const encoded = token
        .slice(algorithm.length + 1)
        .replace(/-/g, "+")
        .replace(/_/g, "/");
      if (
        encoded.length > actual[algorithm].length - algorithm.length - 1 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
      )
        continue;
      try {
        const decoded = atob(encoded);
        if (decoded.length !== Number(algorithm.slice(3)) / 8) continue;
        hasDigest = true;
        if (algorithm + "-" + btoa(decoded) === actual[algorithm])
          return { status: "match", algorithm };
      } catch {
        // A malformed alternative cannot verify this resource.
      }
    }
    return hasDigest
      ? { status: "mismatch", algorithm }
      : { status: "invalid" };
  }
  return { status: "invalid" };
}
