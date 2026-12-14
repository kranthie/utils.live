import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { sampleJpeg } from "./sample-images";

const inputSchema = z.object({
  input: z.string().describe("JPEG image data as base64 or a data URL"),
});
const outputSchema = z.object({
  output: z.string().describe("JPEG dimensions and available EXIF metadata"),
});

const orientations = [
  "",
  "Normal",
  "Mirror horizontally",
  "Rotate 180°",
  "Mirror vertically",
  "Transpose",
  "Rotate 90° clockwise",
  "Transverse",
  "Rotate 90° counterclockwise",
];

function readExif(bytes: Uint8Array): string[] {
  // All offsets in TIFF are relative to its byte-order marker inside this APP1 segment.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function requireRange(offset: number, size: number): void {
    if (offset < 0 || offset + size > view.byteLength) {
      throw new Error(
        "EXIF metadata contains a truncated field or invalid offset."
      );
    }
  }
  requireRange(0, 8);
  const order = view.getUint16(0);
  const little = order === 0x4949;
  if ((!little && order !== 0x4d4d) || view.getUint16(2, little) !== 42) {
    throw new Error("Invalid EXIF TIFF header.");
  }
  const short = (at: number): number => view.getUint16(at, little);
  const long = (at: number): number => view.getUint32(at, little);
  function entryCount(at: number): number {
    if (at < 8)
      throw new Error("EXIF metadata contains an invalid directory offset.");
    requireRange(at, 2);
    const count = short(at);
    requireRange(at + 2, count * 12 + 4);
    return count;
  }

  const fields = new Map<string, string>();
  let subdirectory = 0;
  let gpsDirectory = 0;
  function readDirectory(at: number, isCamera: boolean): void {
    const count = entryCount(at);
    for (let i = 0; i < count; i++) {
      const entry = at + 2 + i * 12;
      const tag = short(entry);
      const type = short(entry + 2);
      const items = long(entry + 4);
      const value = entry + 8;
      const number =
        items === 1
          ? type === 3
            ? short(value)
            : type === 4
              ? long(value)
              : undefined
          : undefined;
      if (
        !isCamera &&
        type === 4 &&
        items === 1 &&
        (tag === 0x8769 || tag === 0x8825)
      ) {
        if (tag === 0x8769) subdirectory = long(value);
        else gpsDirectory = long(value);
        continue;
      }
      const label = (isCamera ? cameraTags : primaryTags).get(tag);
      if (!label) continue;
      if (textFields.has(label) && type === 2 && items > 0) {
        const start = items <= 4 ? value : long(value);
        requireRange(start, items);
        const chars = bytes.subarray(start, start + Math.min(items, 256));
        // Render only printable ASCII up to the TIFF string terminator.
        let text = "";
        for (const char of chars) {
          if (char === 0) break;
          if (char >= 32 && char <= 126) text += String.fromCharCode(char);
        }
        if (text.trim()) fields.set(label, text.trim());
      } else if (label === "Orientation" && number !== undefined) {
        fields.set(label, `${number} (${orientations[number] || "unknown"})`);
      } else if (number !== undefined && numericFields.has(label)) {
        fields.set(label, String(number));
      } else if (type === 5 && items === 1 && rationalFields.has(label)) {
        const start = long(value);
        requireRange(start, 8);
        const numerator = long(start);
        const denominator = long(start + 4);
        if (!denominator) continue;
        const decimal = Number((numerator / denominator).toFixed(3));
        const display =
          label === "Exposure time"
            ? `${denominator === 1 ? numerator : `${numerator}/${denominator}`} s`
            : label === "Aperture"
              ? `f/${decimal}`
              : `${decimal} mm`;
        fields.set(label, display);
      }
    }
  }
  readDirectory(long(4), false);
  if (subdirectory) readDirectory(subdirectory, true);
  const hasGps = gpsDirectory > 0 && entryCount(gpsDirectory) > 0;
  return [
    ...Array.from(fields, ([label, value]) => `${label}: ${value}`),
    `GPS metadata: ${hasGps ? "present (coordinates hidden)" : "absent"}`,
  ];
}

const primaryTags = new Map([
  [0x0100, "TIFF width"],
  [0x0101, "TIFF height"],
  [0x010f, "Camera make"],
  [0x0110, "Camera model"],
  [0x0112, "Orientation"],
  [0x0131, "Software"],
  [0x0132, "Date modified"],
]);
const cameraTags = new Map([
  [0x829a, "Exposure time"],
  [0x829d, "Aperture"],
  [0x8827, "ISO"],
  [0x9003, "Date taken"],
  [0x9004, "Date digitized"],
  [0x920a, "Focal length"],
  [0xa002, "EXIF pixel width"],
  [0xa003, "EXIF pixel height"],
]);
const textFields = new Set([
  "Camera make",
  "Camera model",
  "Software",
  "Date modified",
  "Date taken",
  "Date digitized",
]);
const numericFields = new Set([
  "TIFF width",
  "TIFF height",
  "ISO",
  "EXIF pixel width",
  "EXIF pixel height",
]);
const rationalFields = new Set(["Exposure time", "Aperture", "Focal length"]);
const frameMarkers = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function execute({
  input,
}: z.infer<typeof inputSchema>): z.infer<typeof outputSchema> {
  const source = input.trim();
  if (!source) throw new Error("Input cannot be empty");
  if (source.length > 5 * 1024 * 1024)
    throw new Error("JPEG base64 input exceeds the 5 MB input limit.");
  const encoded = source.replace(/^data:[^,]*;base64,/i, "");
  let bytes: Uint8Array;
  try {
    const raw = atob(encoded);
    bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  } catch {
    throw new Error("Choose a JPEG file or paste its base64 data.");
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error(
      "Unsupported image format. Choose a JPEG file or paste JPEG base64."
    );
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  let dimensions = "";
  let exif: string[] | undefined;
  while (offset < bytes.length && bytes[offset] === 0xff) {
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9) break;
    if (
      marker === 0x01 ||
      (marker !== undefined && marker >= 0xd0 && marker <= 0xd7)
    )
      continue;
    if (offset + 2 > bytes.length || marker === undefined) break;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > bytes.length) break;
    const start = offset + 2;
    const end = offset + length;
    if (frameMarkers.has(marker)) {
      if (length < 8) break;
      dimensions = `JPEG dimensions: ${view.getUint16(start + 3)} × ${view.getUint16(start + 1)} px`;
    } else if (
      marker === 0xe1 &&
      !exif &&
      length >= 8 &&
      bytes[start] === 0x45 &&
      bytes[start + 1] === 0x78 &&
      bytes[start + 2] === 0x69 &&
      bytes[start + 3] === 0x66 &&
      bytes[start + 4] === 0 &&
      bytes[start + 5] === 0
    ) {
      exif = readExif(bytes.subarray(start + 6, end));
    } else if (marker === 0xda && dimensions) {
      return {
        output: [dimensions, ...(exif ?? ["No EXIF metadata found."])].join(
          "\n"
        ),
      };
    }
    offset = end;
  }
  throw new Error("JPEG headers are incomplete or malformed.");
}

export const exifReader = defineTool({
  meta: {
    id: "image/exif-reader",
    name: "EXIF Reader",
    description:
      "Inspect JPEG dimensions and embedded EXIF camera, orientation, date, and exposure fields locally in your browser. Check whether GPS metadata is present without displaying coordinates.",
    category: "image",
    subgroup: "Analysis",
    tier: ToolTier.CLIENT,
    ui: {
      outputRenderer: "code",
      outputLanguage: "plaintext",
      allowFileUpload: true,
      acceptedFileTypes: ["image/jpeg", ".jpeg", ".jpg"],
      // Base64 plus the data URL and JSON wrapper must fit the 5 MiB executor limit.
      maxFileSize: Math.floor((5 * 1024 * 1024 - 128) / 4) * 3,
    },
    keywords: ["exif", "metadata", "jpeg", "camera", "gps"],
    examples: [
      {
        title: "Read JPEG Metadata",
        description: "Read the dimensions and software tag of a small JPEG.",
        input: sampleJpeg,
        output:
          "JPEG dimensions: 96 × 64 px\nSoftware: utils.live sample\nGPS metadata: absent",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
