import { z } from "zod";
import QRCode from "qrcode";
import { modulesToSvg } from "./qr-svg";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  text: z.string().min(1).max(4296).describe("Text or URL to encode"),
  size: z
    .number()
    .min(100)
    .max(1000)
    .default(300)
    .describe("QR code size in pixels"),
  logoSize: z
    .number()
    .min(20)
    .max(200)
    .default(60)
    .describe(
      "Maximum logo width in pixels (limited to 20% of the symbol width)"
    ),
  darkColor: z.string().default("#000000").describe("Dark module color"),
  lightColor: z.string().default("#ffffff").describe("Light module color"),
  logoPlaceholder: z
    .boolean()
    .default(true)
    .describe("Show a placeholder area for logo"),
});

const outputSchema = z.object({
  output: z.string().describe("QR code SVG with logo area"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const qr = QRCode.create(input.text, { errorCorrectionLevel: "H" });
  return {
    output: modulesToSvg(
      qr.modules,
      input.size,
      input.darkColor,
      input.lightColor,
      input.logoPlaceholder ? input.logoSize : 0
    ),
  };
}

export const qrWithLogo = defineTool({
  meta: {
    id: "diagram/qr-with-logo",
    name: "QR Code with Logo",
    description:
      "Free online QR code with logo generator — create QR codes as SVG with a centered logo placeholder area instantly in your browser. No data is stored. Uses high error correction to maintain scannability with the logo area.",
    category: "diagram",
    subgroup: "QR Codes",
    tier: ToolTier.CLIENT,
    keywords: ["qr", "code", "logo", "brand", "custom"],
    examples: [
      {
        title: "Branded QR Code",
        description: "Generate a QR code with a logo placeholder area",
        input: {
          text: "https://example.com",
          size: 300,
          logoSize: 60,
          darkColor: "#000000",
          lightColor: "#ffffff",
          logoPlaceholder: true,
        },
        output:
          "A scannable SVG encoding https://example.com with a centered logo placeholder.",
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
