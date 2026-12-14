/** Encode whole groups of three so only the final chunk can contain padding. */
export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  const chunks: string[] = [];
  const chunkSize = 3 * 8192;
  for (let start = 0; start < bytes.length; start += chunkSize) {
    chunks.push(
      btoa(String.fromCharCode(...bytes.subarray(start, start + chunkSize)))
    );
  }
  const encoded = chunks.join("");
  return urlSafe
    ? encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
    : encoded;
}

export function base64ToBytes(
  value: string,
  urlSafe = false
): Uint8Array<ArrayBuffer> {
  const compact = value.replace(/[\t\n\f\r ]/g, "");
  const alphabet = urlSafe
    ? /^[A-Za-z0-9_-]*={0,2}$/
    : /^[A-Za-z0-9+/]*={0,2}$/;
  if (
    !alphabet.test(compact) ||
    compact.length % 4 === 1 ||
    (compact.endsWith("=") && compact.length % 4 !== 0)
  ) {
    throw new Error("Invalid Base64 alphabet, length or padding");
  }
  const normalized = urlSafe
    ? compact.replace(/-/g, "+").replace(/_/g, "/")
    : compact;
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
