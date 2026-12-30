export interface DecodingCandidate {
  encoding: string;
  text: string;
}

// The same word, café, with and without an explicit byte-order mark.
// Keep the source bytes intact until the visitor chooses a preview.
export const charsetSamples = [
  { label: "UTF-8", bytes: [0x63, 0x61, 0x66, 0xc3, 0xa9] },
  { label: "Windows-1252", bytes: [0x63, 0x61, 0x66, 0xe9] },
  {
    label: "UTF-16LE",
    bytes: [0xff, 0xfe, 0x63, 0, 0x61, 0, 0x66, 0, 0xe9, 0],
  },
] as const;

type FileEvidence =
  | { kind: "validMark" | "unsupportedMark" | "invalidMark"; encoding: string }
  | { kind: "validUtf8" | "invalidUtf8" | "identicalText" };

interface FileInspection {
  evidence: FileEvidence;
  candidates: DecodingCandidate[];
  initialEncoding: string;
}

const marks = [
  { bytes: [0x00, 0x00, 0xfe, 0xff], encoding: "UTF-32BE" },
  { bytes: [0xff, 0xfe, 0x00, 0x00], encoding: "UTF-32LE" },
  { bytes: [0xef, 0xbb, 0xbf], encoding: "UTF-8" },
  { bytes: [0xff, 0xfe], encoding: "UTF-16LE" },
  { bytes: [0xfe, 0xff], encoding: "UTF-16BE" },
];

// UTF-32LE and UTF-16LE with a leading NUL share the same prefix.
// Offer both choices before removing anything from the original file.
export function byteOrderMarks(bytes: Uint8Array): typeof marks {
  return marks.filter(({ bytes: prefix }) =>
    prefix.every((byte, index) => bytes[index] === byte)
  );
}

export function withoutMarkName(name: string): string {
  const ending =
    /\.(txt|csv|tsv|json|jsonl|ndjson|xml|yaml|yml|md|srt|vtt|log|ini|toml|properties)$/i;
  const stem = name.replace(/[\u202A-\u202E\u2066-\u2069]/g, "");
  return ending.test(stem)
    ? stem.replace(ending, ".no-bom$&")
    : stem + ".no-bom.txt";
}

function decode(
  bytes: Uint8Array<ArrayBuffer>,
  encoding: string
): DecodingCandidate | null {
  try {
    return {
      encoding,
      text: new TextDecoder(encoding, { fatal: true }).decode(bytes),
    };
  } catch {
    return null;
  }
}

export function inspectCharsetFile(
  bytes: Uint8Array<ArrayBuffer>,
  mark = byteOrderMarks(bytes)[0]
): FileInspection {
  if (mark) {
    const result = decode(bytes, mark.encoding);
    if (!result) {
      return {
        evidence: {
          kind: mark.encoding.startsWith("UTF-32")
            ? "unsupportedMark"
            : "invalidMark",
          encoding: mark.encoding,
        },
        candidates: [],
        initialEncoding: "",
      };
    }
    return {
      evidence: { kind: "validMark", encoding: mark.encoding },
      candidates: [result],
      initialEncoding: result.encoding,
    };
  }

  const utf8 = decode(bytes, "UTF-8");
  const windows = decode(bytes, "Windows-1252");
  const candidates = [utf8, windows].filter(
    (value): value is DecodingCandidate => value !== null
  );
  let kind: "validUtf8" | "invalidUtf8" | "identicalText" = utf8
    ? "validUtf8"
    : "invalidUtf8";
  if (utf8 && windows && utf8.text === windows.text) {
    kind = "identicalText";
  }
  return { evidence: { kind }, candidates, initialEncoding: "" };
}
