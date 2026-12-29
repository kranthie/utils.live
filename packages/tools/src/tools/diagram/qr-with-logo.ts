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
          '<svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300"><rect width="300" height="300" fill="#ffffff"/><rect x="126.8" y="126.8" width="46.400000000000006" height="46.400000000000006" fill="#ffffff" stroke="#000000" stroke-width="1"/><text x="150" y="150" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="11.600000000000001" fill="#000000">LOGO</text><path fill="#000000" d="M34 34h56v8h-56zM114 34h32v8h-32zM162 34h8v8h-8zM210 34h56v8h-56zM34 42h8v8h-8zM82 42h8v8h-8zM106 42h40v8h-40zM170 42h8v8h-8zM210 42h8v8h-8zM258 42h8v8h-8zM34 50h8v8h-8zM50 50h24v8h-24zM82 50h8v8h-8zM106 50h8v8h-8zM122 50h8v8h-8zM138 50h8v8h-8zM154 50h8v8h-8zM178 50h16v8h-16zM210 50h8v8h-8zM226 50h24v8h-24zM258 50h8v8h-8zM34 58h8v8h-8zM50 58h24v8h-24zM82 58h8v8h-8zM114 58h16v8h-16zM138 58h40v8h-40zM210 58h8v8h-8zM226 58h24v8h-24zM258 58h8v8h-8zM34 66h8v8h-8zM50 66h24v8h-24zM82 66h8v8h-8zM98 66h24v8h-24zM130 66h8v8h-8zM146 66h24v8h-24zM186 66h8v8h-8zM210 66h8v8h-8zM226 66h24v8h-24zM258 66h8v8h-8zM34 74h8v8h-8zM82 74h8v8h-8zM122 74h16v8h-16zM146 74h8v8h-8zM162 74h32v8h-32zM210 74h8v8h-8zM258 74h8v8h-8zM34 82h56v8h-56zM98 82h8v8h-8zM114 82h8v8h-8zM130 82h8v8h-8zM146 82h8v8h-8zM162 82h8v8h-8zM178 82h8v8h-8zM194 82h8v8h-8zM210 82h56v8h-56zM98 90h8v8h-8zM122 90h24v8h-24zM154 90h16v8h-16zM194 90h8v8h-8zM50 98h16v8h-16zM82 98h48v8h-48zM138 98h24v8h-24zM178 98h8v8h-8zM202 98h16v8h-16zM226 98h8v8h-8zM50 106h8v8h-8zM66 106h8v8h-8zM90 106h8v8h-8zM106 106h16v8h-16zM170 106h16v8h-16zM194 106h56v8h-56zM258 106h8v8h-8zM42 114h8v8h-8zM74 114h24v8h-24zM122 114h8v8h-8zM138 114h8v8h-8zM178 114h24v8h-24zM210 114h8v8h-8zM226 114h8v8h-8zM242 114h16v8h-16zM42 122h16v8h-16zM66 122h8v8h-8zM114 122h8v8h-8zM178 122h8v8h-8zM194 122h8v8h-8zM218 122h16v8h-16zM258 122h8v8h-8zM42 130h16v8h-16zM74 130h40v8h-40zM178 130h32v8h-32zM218 130h8v8h-8zM242 130h24v8h-24zM34 138h24v8h-24zM106 138h16v8h-16zM178 138h16v8h-16zM210 138h16v8h-16zM234 138h16v8h-16zM258 138h8v8h-8zM34 146h8v8h-8zM74 146h16v8h-16zM98 146h8v8h-8zM114 146h8v8h-8zM178 146h32v8h-32zM218 146h24v8h-24zM250 146h16v8h-16zM42 154h8v8h-8zM58 154h16v8h-16zM98 154h24v8h-24zM194 154h8v8h-8zM226 154h16v8h-16zM250 154h8v8h-8zM34 162h40v8h-40zM82 162h8v8h-8zM218 162h24v8h-24zM74 170h8v8h-8zM90 170h32v8h-32zM186 170h8v8h-8zM210 170h16v8h-16zM34 178h8v8h-8zM74 178h32v8h-32zM114 178h16v8h-16zM170 178h16v8h-16zM194 178h8v8h-8zM210 178h16v8h-16zM234 178h8v8h-8zM58 186h24v8h-24zM90 186h40v8h-40zM138 186h8v8h-8zM170 186h8v8h-8zM194 186h32v8h-32zM242 186h24v8h-24zM42 194h16v8h-16zM82 194h16v8h-16zM114 194h8v8h-8zM154 194h16v8h-16zM178 194h72v8h-72zM258 194h8v8h-8zM98 202h16v8h-16zM138 202h8v8h-8zM154 202h16v8h-16zM178 202h8v8h-8zM194 202h8v8h-8zM226 202h16v8h-16zM258 202h8v8h-8zM34 210h56v8h-56zM98 210h8v8h-8zM114 210h32v8h-32zM162 210h8v8h-8zM178 210h24v8h-24zM210 210h8v8h-8zM226 210h8v8h-8zM242 210h16v8h-16zM34 218h8v8h-8zM82 218h8v8h-8zM114 218h8v8h-8zM138 218h16v8h-16zM170 218h8v8h-8zM194 218h8v8h-8zM226 218h8v8h-8zM250 218h16v8h-16zM34 226h8v8h-8zM50 226h24v8h-24zM82 226h8v8h-8zM106 226h8v8h-8zM122 226h8v8h-8zM138 226h40v8h-40zM194 226h56v8h-56zM258 226h8v8h-8zM34 234h8v8h-8zM50 234h24v8h-24zM82 234h8v8h-8zM98 234h8v8h-8zM114 234h48v8h-48zM170 234h24v8h-24zM226 234h16v8h-16zM250 234h8v8h-8zM34 242h8v8h-8zM50 242h24v8h-24zM82 242h8v8h-8zM98 242h24v8h-24zM138 242h16v8h-16zM162 242h24v8h-24zM194 242h8v8h-8zM218 242h8v8h-8zM234 242h16v8h-16zM258 242h8v8h-8zM34 250h8v8h-8zM82 250h8v8h-8zM106 250h32v8h-32zM154 250h8v8h-8zM178 250h8v8h-8zM210 250h8v8h-8zM226 250h16v8h-16zM250 250h8v8h-8zM34 258h56v8h-56zM114 258h8v8h-8zM130 258h8v8h-8zM146 258h8v8h-8zM162 258h32v8h-32zM210 258h16v8h-16zM250 258h8v8h-8z"/></svg>',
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
