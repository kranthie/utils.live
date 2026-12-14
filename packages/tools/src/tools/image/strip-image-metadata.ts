interface CleanedImage {
  bytes: Uint8Array;
  removed: Set<string>;
}

function startsWith(
  bytes: Uint8Array,
  offset: number,
  end: number,
  signature: string
): boolean {
  if (offset + signature.length > end) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[offset + i] !== signature.charCodeAt(i)) return false;
  }
  return true;
}

/** Find the next structural marker, skipping stuffed FF bytes and in-scan restarts. */
function scanEnd(bytes: Uint8Array, offset: number): number {
  for (let i = offset; i < bytes.length; i++) {
    if (bytes[i] !== 0xff) continue;
    const start = i;
    while (bytes[i] === 0xff) i++;
    const code = bytes[i];
    if (
      code === 0 ||
      code === 0x01 ||
      (code !== undefined && code >= 0xd0 && code <= 0xd7)
    )
      continue;
    return start;
  }
  return bytes.length;
}

function jpegLabel(
  bytes: Uint8Array,
  marker: number,
  body: number,
  end: number
): string {
  if (marker === 0xfe) return "COM";
  if (marker === 0xe1 && startsWith(bytes, body, end, "Exif\0\0"))
    return "EXIF";
  if (
    marker === 0xe1 &&
    (startsWith(bytes, body, end, "http://ns.adobe.com/xap/1.0/\0") ||
      startsWith(bytes, body, end, "http://ns.adobe.com/xmp/extension/\0"))
  )
    return "XMP";
  if (marker === 0xed && startsWith(bytes, body, end, "Photoshop 3.0\0"))
    return "Photoshop / IPTC";
  if (marker === 0xe2 && startsWith(bytes, body, end, "ICC_PROFILE\0"))
    return "ICC";
  return `APP${marker - 0xe0}`;
}

export function stripJpegMetadata(bytes: Uint8Array): CleanedImage {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8)
    throw new Error("Invalid JPEG signature.");
  const output = new Uint8Array(bytes.length);
  const removed = new Set<string>();
  output.set(bytes.subarray(0, 2));
  let written = 2;
  let offset = 2;
  let hasFrame = false;
  let hasScan = false;
  let inScan = false;
  const malformed = (): never => {
    throw new Error("Invalid or incomplete JPEG marker structure.");
  };

  function copy(start: number, end: number): void {
    output.set(bytes.subarray(start, end), written);
    written += end - start;
  }

  while (offset < bytes.length) {
    if (inScan) {
      const end = scanEnd(bytes, offset);
      copy(offset, end);
      offset = end;
    }
    const start = offset;
    if (bytes[offset] !== 0xff) return malformed();
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9) {
      if (!hasScan) return malformed();
      copy(start, offset);
      if (offset < bytes.length) removed.add("EOI+");
      return { bytes: output.subarray(0, written), removed };
    }
    if (
      marker === undefined ||
      marker < 0xc0 ||
      marker === 0xd8 ||
      (marker >= 0xd0 && marker <= 0xd7) ||
      offset + 2 > bytes.length
    )
      return malformed();
    const length = bytes[offset]! * 256 + bytes[offset + 1]!;
    const end = offset + length;
    const body = offset + 2;
    if (length < 2 || end > bytes.length) return malformed();
    if (marker === 0xe2 && startsWith(bytes, body, end, "MPF\0"))
      throw new Error(
        "Multi-picture JPEGs (MPF/MPO) are unsupported. Export a single image first."
      );

    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      if (
        length < 11 ||
        !bytes[body + 5] ||
        length !== 8 + 3 * bytes[body + 5]!
      )
        return malformed();
      hasFrame = true;
    }
    if (marker === 0xda) {
      if (!hasFrame || length < 8 || length !== 6 + 2 * bytes[body]!)
        return malformed();
      hasScan = true;
    }
    // DNL is the one length-bearing marker that can interrupt and resume a scan.
    inScan = marker === 0xda || (inScan && marker === 0xdc);
    if (
      marker === 0xe0 &&
      length >= 16 &&
      startsWith(bytes, body, end, "JFIF\0")
    ) {
      // Retain density and the JFIF color interpretation, omitting thumbnail bytes.
      output.set([0xff, 0xe0, 0, 16], written);
      written += 4;
      copy(body, body + 12);
      output.set([0, 0], written);
      written += 2;
      if (length > 16 || bytes[body + 12] || bytes[body + 13])
        removed.add("JFIF thumbnail");
    } else if (
      marker === 0xee &&
      length >= 14 &&
      startsWith(bytes, body, end, "Adobe") &&
      bytes[body + 11]! <= 2
    ) {
      // Adobe's transform byte controls RGB/YCbCr/CMYK interpretation.
      output.set([0xff, 0xee, 0, 14], written);
      written += 4;
      copy(body, body + 12);
      if (length > 14) removed.add("APP14");
    } else if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
      removed.add(jpegLabel(bytes, marker, body, end));
    } else {
      copy(start, end);
    }
    offset = end;
  }
  return malformed();
}

const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
const imageChunks = new Set([
  "IHDR",
  "PLTE",
  "IDAT",
  "IEND",
  "tRNS",
  "cHRM",
  "gAMA",
  "sRGB",
  "sBIT",
  "bKGD",
  "pHYs",
  "cICP",
  "mDCV",
  "cLLI",
  "acTL",
  "fcTL",
  "fdAT",
]);
const namedMetadata = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "iCCP", "tIME"]);
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let value = i;
  for (let bit = 0; bit < 8; bit++)
    value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value >>> 0;
});

export function stripPngMetadata(bytes: Uint8Array): CleanedImage {
  if (!pngSignature.every((value, i) => bytes[i] === value))
    throw new Error("Invalid PNG signature.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const output = new Uint8Array(bytes.length);
  output.set(pngSignature);
  const removed = new Set<string>();
  let offset = 8;
  let written = 8;
  let hasData = false;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const end = offset + 12 + length;
    if (end > bytes.length) break;
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (!/^[A-Za-z]{4}$/.test(type) || (offset === 8) !== (type === "IHDR"))
      break;
    if (
      (type === "IHDR" && length !== 13) ||
      (type === "IEND" && (length !== 0 || !hasData))
    )
      break;
    let crc = 0xffffffff;
    for (let i = offset + 4; i < end - 4; i++)
      crc = crcTable[(crc ^ bytes[i]!) & 255]! ^ (crc >>> 8);
    if (~crc >>> 0 !== view.getUint32(end - 4)) break;
    if (imageChunks.has(type)) {
      output.set(bytes.subarray(offset, end), written);
      written += end - offset;
    } else if (type[0] === type[0]!.toUpperCase()) {
      throw new Error("Unsupported critical PNG chunk.");
    } else {
      removed.add(namedMetadata.has(type) ? type : "PNG ancillary");
    }
    if (type === "IDAT" && length > 0) hasData = true;
    if (type === "IEND") {
      if (end < bytes.length) removed.add("IEND+");
      return { bytes: output.subarray(0, written), removed };
    }
    offset = end;
  }
  throw new Error("Invalid or incomplete PNG chunk structure or checksum.");
}
