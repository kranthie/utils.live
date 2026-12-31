import { base64ToBytes, bytesToBase64 } from "../../core/base64-bytes";

// Identity comes from the bytes. Raw Base64 has no MIME label, and a pasted
// data URL can have a stale one. Pixel decoding still belongs to the browser.
function detectMimeType(
  bytes: Uint8Array,
  wholeFile?: () => Uint8Array
): string | undefined {
  const head = String.fromCharCode(...bytes.subarray(0, 16));
  if (head.startsWith("\xff\xd8\xff") && bytes.length >= 12)
    return "image/jpeg";
  if (
    head.startsWith("\x89PNG\r\n\x1a\n") &&
    head.slice(12) === "IHDR" &&
    bytes.length >= 45
  )
    return "image/png";
  if (/^GIF8[79]a/.test(head) && bytes.length >= 13) return "image/gif";
  if (
    head.startsWith("RIFF") &&
    head.slice(8, 12) === "WEBP" &&
    bytes.length >= 20
  )
    return "image/webp";
  if (head.startsWith("BM") && bytes.length >= 26) return "image/bmp";
  if (head.startsWith("\0\0\x01\0") && bytes.length >= 22)
    return "image/x-icon";
  if (/^ftypavi[fs]$/.test(head.slice(4, 12))) return "image/avif";
  const encoding = head.startsWith("\xff\xfe")
    ? "utf-16le"
    : head.startsWith("\xfe\xff")
      ? "utf-16be"
      : "utf-8";
  const decode = (data: Uint8Array): string =>
    new TextDecoder(encoding).decode(data).trimStart();
  const prefix = decode(bytes.subarray(0, 8192));
  const match = svgPrefix(prefix);
  if (match === "svg") return "image/svg+xml";
  // A long export comment or processing instruction can put the actual root
  // beyond the preview. Only consult the remaining bytes if the prefix may
  // still be XML. Normal images never need a second full Base64 decode.
  if (match === "incomplete" && (wholeFile || bytes.length > 8192)) {
    if (svgPrefix(decode(wholeFile?.() ?? bytes)) === "svg")
      return "image/svg+xml";
  }
}

function svgPrefix(prefix: string): "svg" | "incomplete" | undefined {
  // Skip XML preamble tokens individually, so a string of comments cannot
  // cause regex backtracking across every possible sequence of endings.
  while (prefix.startsWith("<!") || prefix.startsWith("<?")) {
    const terminator = prefix.startsWith("<!--")
      ? "-->"
      : prefix.startsWith("<?")
        ? "?>"
        : ">";
    const end = prefix.indexOf(terminator);
    if (end < 0) return "incomplete";
    prefix = prefix.slice(end + terminator.length).trimStart();
  }
  if (/^<svg(?=[\s/>])/.test(prefix)) return "svg";
  if ("<svg".startsWith(prefix)) return "incomplete";
}

/** Identify a bare payload for a local preview without decoding a multi-megabyte file twice. */
export function rawImageUrl(body: string): string {
  let mime: string | undefined;
  // Decode complete groups only. Wrapped Base64 may contain whitespace.
  const sample = body.slice(0, 16384).replace(/[\t\r\n\f ]/g, "");
  const partial = body.length > 16384 || sample.length > 10924;
  try {
    if (partial && sample.length >= 64) {
      const length = Math.min(10924, sample.length - (sample.length % 4));
      mime = detectMimeType(base64ToBytes(sample.slice(0, length)), () =>
        base64ToBytes(body)
      );
    } else {
      mime = detectMimeType(base64ToBytes(body));
    }
  } catch {
    // Leave final validation and error messages to the image decoder.
  }
  return "data:" + (mime ?? "image/png") + ";base64," + body;
}

export function readImageData(
  input: string,
  rawMimeType = "auto"
): { mimeType: string; dataUrl: string; base64: string; byteLength: number } {
  const source = input.trim();
  if (!source) throw new Error("Input cannot be empty");
  const header = /^data:(image\/[\w.+-]+)(;charset=[\w-]+)?(;base64)?,/i.exec(
    source
  );
  if (!header && /^data:/i.test(source)) {
    throw new Error(
      "Use an image data URL or paste the Base64 payload on its own."
    );
  }
  const declared = header?.[1]
    ?.toLowerCase()
    .replace(/^image\/jpg$/, "image/jpeg");
  const body = source.slice(header?.[0].length ?? 0);
  let bytes: Uint8Array;
  let base64: string;
  if (header && !header[3]) {
    if (declared !== "image/svg+xml")
      throw new Error("The image data URL must include a Base64 marker.");
    try {
      bytes = new TextEncoder().encode(decodeURIComponent(body));
    } catch {
      throw new Error("Invalid percent encoding in SVG data URL.");
    }
    base64 = bytesToBase64(bytes);
  } else {
    base64 = body.replace(/[\t\r\n\f ]/g, "");
    bytes = base64ToBytes(base64);
  }
  const detected = detectMimeType(bytes);
  if (!detected)
    throw new Error(
      "Unrecognized image data. Paste the complete image or choose an image file."
    );
  if (declared && declared !== detected) {
    throw new Error(
      "Image data is " +
        detected +
        " but the URL declares " +
        declared +
        ". Remove the prefix to detect the format."
    );
  }
  // An explicitly chosen label only applies when wrapping a bare payload.
  const mimeType = !header && rawMimeType !== "auto" ? rawMimeType : detected;
  const charset = header?.[2] ?? "";
  return {
    base64,
    byteLength: bytes.length,
    mimeType,
    dataUrl: "data:" + mimeType + charset + ";base64," + base64,
  };
}
