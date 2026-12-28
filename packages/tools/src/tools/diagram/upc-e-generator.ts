import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { upcACheckDigit, UPC_ODD_PATTERNS } from "./upc-encoding";

const inputSchema = z.object({
  digits: z
    .string()
    .regex(/^\d{6,8}$/, "Must be 6, 7, or 8 digits")
    .describe(
      "6 payload digits (system 0), 7 digits including system 0 or 1, or all 8 digits including the check digit"
    ),
  height: z
    .number()
    .min(20)
    .max(200)
    .default(70)
    .describe("Barcode height in pixels"),
  showText: z.boolean().default(true).describe("Show digits below barcode"),
});

const outputSchema = z.object({
  output: z.string().describe("UPC-E barcode as SVG string"),
  upce: z.string().describe("Complete eight-digit UPC-E"),
  upca: z.string().describe("Equivalent twelve-digit UPC-A"),
  checkDigit: z
    .number()
    .describe("Checksum calculated from the expanded UPC-A"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const EVEN_PARITY = [
  "0100111",
  "0110011",
  "0011011",
  "0100001",
  "0011101",
  "0111001",
  "0000101",
  "0010001",
  "0001001",
  "0010111",
];

// Number system 0 uses these parity patterns. System 1 inverts each position.
const PARITY_PATTERNS = [
  "EEEOOO",
  "EEOEOO",
  "EEOOEO",
  "EEOOOE",
  "EOEEOO",
  "EOOEEO",
  "EOOOEE",
  "EOEOEO",
  "EOEOOE",
  "EOOEOE",
];

function expandPayload(payload: string): string {
  // The last compressed digit selects where zeroes were removed from the UPC-A.
  const mode = payload.charAt(5);
  if (mode <= "2") {
    return payload.slice(0, 2) + mode + "0000" + payload.slice(2, 5);
  }
  if (mode === "3") {
    if (payload.charAt(2) < "3") {
      throw new Error(
        "A UPC-E payload ending in 3 needs a third digit from 3 to 9."
      );
    }
    return payload.slice(0, 3) + "00000" + payload.slice(3, 5);
  }
  if (mode === "4") {
    if (payload.charAt(3) === "0") {
      throw new Error(
        "A UPC-E payload ending in 4 needs a nonzero fourth digit."
      );
    }
    return payload.slice(0, 4) + "00000" + payload.charAt(4);
  }
  if (payload.charAt(4) === "0") {
    throw new Error(
      "A UPC-E payload ending in 5–9 needs a nonzero fifth digit."
    );
  }
  return payload.slice(0, 5) + "0000" + mode;
}

function execute(input: Input): Output {
  const digits = input.digits.length === 6 ? "0" + input.digits : input.digits;
  const system = digits.charAt(0);
  if (system !== "0" && system !== "1") {
    throw new Error(
      "The first digit of a seven- or eight-digit UPC-E must be number system 0 or 1."
    );
  }
  const payload = digits.slice(1, 7);
  const expanded = system + expandPayload(payload);
  const checkDigit = upcACheckDigit(expanded);
  if (digits.length === 8 && digits.charAt(7) !== String(checkDigit)) {
    throw new Error(
      `Invalid check digit. Expected ${checkDigit}, got ${digits.charAt(7)}.`
    );
  }
  const upce = system + payload + checkDigit;
  const upca = expanded + checkDigit;
  const parityPattern = PARITY_PATTERNS[checkDigit]!;
  const evenMarker = system === "0" ? "E" : "O";
  let bars = "101";
  for (let i = 0; i < payload.length; i++) {
    const patterns =
      parityPattern.charAt(i) === evenMarker ? EVEN_PARITY : UPC_ODD_PATTERNS;
    bars += patterns[Number(payload.charAt(i))];
  }

  bars += "010101"; // End guard for UPC-E

  // Generate SVG
  const barWidth = 2;
  const barcodeWidth = bars.length * barWidth;
  const quietZone = 18;
  const totalWidth = barcodeWidth + quietZone * 2;
  const totalHeight = input.height + (input.showText ? 20 : 0) + 10;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${totalHeight}" width="${totalWidth}" height="${totalHeight}">`;
  svg += `<title>UPC-E ${upce}</title><desc>Equivalent UPC-A ${upca}. Check digit ${checkDigit}.</desc>`;
  svg += `<rect width="${totalWidth}" height="${totalHeight}" fill="white"/>`;

  for (let i = 0; i < bars.length; i++) {
    if (bars[i] === "1") {
      const isGuard = i < 3 || i >= bars.length - 6;
      const barH = isGuard ? input.height + 5 : input.height;
      svg += `<rect x="${quietZone + i * barWidth}" y="5" width="${barWidth}" height="${barH}" fill="black"/>`;
    }
  }

  if (input.showText) {
    svg += `<text x="${totalWidth / 2}" y="${input.height + 18}" text-anchor="middle" font-family="monospace" font-size="11" letter-spacing="2">${upce}</text>`;
  }

  svg += "</svg>";
  return { output: svg, upce, upca, checkDigit };
}

export const upcEGenerator = defineTool({
  meta: {
    id: "diagram/upc-e-generator",
    name: "UPC-E Generator",
    description:
      "Generate a UPC-E barcode for number system 0 or 1, check its supplied digit against the expanded UPC-A, and download an SVG label locally.",
    category: "diagram",
    subgroup: "Barcodes",
    tier: ToolTier.CLIENT,
    keywords: ["barcode", "upc", "upce", "generate", "compact"],
    examples: [
      {
        title: "Expand a compressed product code",
        description: "Generate UPC-E 04252614 for UPC-A 042100005264.",
        input: { digits: "425261", height: 70, showText: true },
        output:
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 138 100" width="138" height="100"><title>UPC-E 04252614</title><desc>Equivalent UPC-A 042100005264. Check digit 4.</desc><rect width="138" height="100" fill="white"/><rect x="18" y="5" width="2" height="75" fill="black"/><rect x="22" y="5" width="2" height="75" fill="black"/><rect x="28" y="5" width="2" height="70" fill="black"/><rect x="30" y="5" width="2" height="70" fill="black"/><rect x="32" y="5" width="2" height="70" fill="black"/><rect x="36" y="5" width="2" height="70" fill="black"/><rect x="42" y="5" width="2" height="70" fill="black"/><rect x="48" y="5" width="2" height="70" fill="black"/><rect x="50" y="5" width="2" height="70" fill="black"/><rect x="54" y="5" width="2" height="70" fill="black"/><rect x="56" y="5" width="2" height="70" fill="black"/><rect x="58" y="5" width="2" height="70" fill="black"/><rect x="64" y="5" width="2" height="70" fill="black"/><rect x="70" y="5" width="2" height="70" fill="black"/><rect x="72" y="5" width="2" height="70" fill="black"/><rect x="76" y="5" width="2" height="70" fill="black"/><rect x="78" y="5" width="2" height="70" fill="black"/><rect x="82" y="5" width="2" height="70" fill="black"/><rect x="86" y="5" width="2" height="70" fill="black"/><rect x="88" y="5" width="2" height="70" fill="black"/><rect x="90" y="5" width="2" height="70" fill="black"/><rect x="92" y="5" width="2" height="70" fill="black"/><rect x="98" y="5" width="2" height="70" fill="black"/><rect x="100" y="5" width="2" height="70" fill="black"/><rect x="106" y="5" width="2" height="70" fill="black"/><rect x="110" y="5" width="2" height="75" fill="black"/><rect x="114" y="5" width="2" height="75" fill="black"/><rect x="118" y="5" width="2" height="75" fill="black"/><text x="69" y="88" text-anchor="middle" font-family="monospace" font-size="11" letter-spacing="2">04252614</text></svg>',
      },
    ],
    ui: {
      outputRenderer: "html",
      downloadFormat: "svg",
    },
  },
  inputSchema,
  outputSchema,
  execute,
});
