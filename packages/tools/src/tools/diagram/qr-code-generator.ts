import { z } from "zod";
import QRCode from "qrcode";
import { modulesToSvg } from "./qr-svg";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  text: z
    .string()
    .max(4296)
    .default("")
    .describe("Text or URL to encode as QR code"),
  size: z
    .number()
    .min(100)
    .max(1000)
    .default(200)
    .describe("QR code size in pixels"),
  errorCorrection: z
    .enum(["L", "M", "Q", "H"])
    .default("M")
    .describe("Error correction level (L=7%, M=15%, Q=25%, H=30%)"),
  darkColor: z.string().default("#000000").describe("Dark module color"),
  lightColor: z.string().default("#ffffff").describe("Light module color"),
});

const outputSchema = z.object({
  output: z.string().describe("QR code as SVG string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  if (!input.text) {
    return { output: "" };
  }

  const qr = QRCode.create(input.text, {
    errorCorrectionLevel: input.errorCorrection,
  });

  const svg = modulesToSvg(
    qr.modules,
    input.size,
    input.darkColor,
    input.lightColor
  );

  return { output: svg };
}

export const qrCodeGenerator = defineTool({
  meta: {
    id: "diagram/qr-code-generator",
    name: "QR Code Generator",
    description:
      "Free online QR code generator — create QR codes as SVG from text or URLs with customizable size, colors, and error correction instantly in your browser. No data is stored. Supports L/M/Q/H error correction levels.",
    category: "diagram",
    subgroup: "QR Codes",
    tier: ToolTier.CLIENT,
    keywords: ["qr", "code", "barcode", "generate", "svg"],
    examples: [
      {
        title: "URL QR Code",
        description: "Generate a QR code for a website URL",
        input: {
          text: "https://example.com",
          size: 200,
          errorCorrection: "M",
          darkColor: "#000000",
          lightColor: "#ffffff",
        },
        output:
          '<svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><rect width="200" height="200" fill="#ffffff"/><path fill="#000000" d="M25 25h42v6h-42zM91 25h18v6h-18zM121 25h6v6h-6zM133 25h42v6h-42zM25 31h6v6h-6zM61 31h6v6h-6zM85 31h6v6h-6zM103 31h24v6h-24zM133 31h6v6h-6zM169 31h6v6h-6zM25 37h6v6h-6zM37 37h18v6h-18zM61 37h6v6h-6zM73 37h12v6h-12zM91 37h6v6h-6zM109 37h6v6h-6zM133 37h6v6h-6zM145 37h18v6h-18zM169 37h6v6h-6zM25 43h6v6h-6zM37 43h18v6h-18zM61 43h6v6h-6zM73 43h6v6h-6zM103 43h18v6h-18zM133 43h6v6h-6zM145 43h18v6h-18zM169 43h6v6h-6zM25 49h6v6h-6zM37 49h18v6h-18zM61 49h6v6h-6zM73 49h18v6h-18zM103 49h6v6h-6zM121 49h6v6h-6zM133 49h6v6h-6zM145 49h18v6h-18zM169 49h6v6h-6zM25 55h6v6h-6zM61 55h6v6h-6zM73 55h6v6h-6zM91 55h6v6h-6zM109 55h12v6h-12zM133 55h6v6h-6zM169 55h6v6h-6zM25 61h42v6h-42zM73 61h6v6h-6zM85 61h6v6h-6zM97 61h6v6h-6zM109 61h6v6h-6zM121 61h6v6h-6zM133 61h42v6h-42zM73 67h6v6h-6zM109 67h6v6h-6zM121 67h6v6h-6zM25 73h6v6h-6zM37 73h30v6h-30zM97 73h6v6h-6zM133 73h30v6h-30zM31 79h6v6h-6zM49 79h12v6h-12zM73 79h6v6h-6zM85 79h12v6h-12zM103 79h6v6h-6zM127 79h6v6h-6zM139 79h6v6h-6zM163 79h6v6h-6zM25 85h30v6h-30zM61 85h6v6h-6zM73 85h12v6h-12zM103 85h24v6h-24zM139 85h6v6h-6zM151 85h6v6h-6zM163 85h12v6h-12zM25 91h12v6h-12zM43 91h18v6h-18zM73 91h6v6h-6zM85 91h12v6h-12zM103 91h6v6h-6zM115 91h12v6h-12zM133 91h12v6h-12zM169 91h6v6h-6zM31 97h18v6h-18zM61 97h6v6h-6zM91 97h12v6h-12zM109 97h12v6h-12zM127 97h12v6h-12zM145 97h6v6h-6zM157 97h18v6h-18zM25 103h30v6h-30zM73 103h6v6h-6zM85 103h6v6h-6zM121 103h6v6h-6zM139 103h6v6h-6zM151 103h6v6h-6zM163 103h6v6h-6zM25 109h6v6h-6zM61 109h12v6h-12zM85 109h18v6h-18zM115 109h6v6h-6zM133 109h24v6h-24zM163 109h12v6h-12zM25 115h6v6h-6zM43 115h6v6h-6zM67 115h6v6h-6zM91 115h6v6h-6zM109 115h42v6h-42zM169 115h6v6h-6zM25 121h6v6h-6zM37 121h6v6h-6zM55 121h12v6h-12zM73 121h24v6h-24zM121 121h30v6h-30zM157 121h6v6h-6zM73 127h12v6h-12zM97 127h30v6h-30zM145 127h12v6h-12zM25 133h42v6h-42zM103 133h12v6h-12zM121 133h6v6h-6zM133 133h6v6h-6zM145 133h6v6h-6zM157 133h18v6h-18zM25 139h6v6h-6zM61 139h6v6h-6zM73 139h12v6h-12zM97 139h12v6h-12zM121 139h6v6h-6zM145 139h12v6h-12zM163 139h6v6h-6zM25 145h6v6h-6zM37 145h18v6h-18zM61 145h6v6h-6zM73 145h18v6h-18zM97 145h6v6h-6zM109 145h42v6h-42zM157 145h6v6h-6zM169 145h6v6h-6zM25 151h6v6h-6zM37 151h18v6h-18zM61 151h6v6h-6zM73 151h6v6h-6zM115 151h6v6h-6zM127 151h12v6h-12zM145 151h30v6h-30zM25 157h6v6h-6zM37 157h18v6h-18zM61 157h6v6h-6zM73 157h30v6h-30zM115 157h6v6h-6zM151 157h12v6h-12zM169 157h6v6h-6zM25 163h6v6h-6zM61 163h6v6h-6zM91 163h6v6h-6zM109 163h6v6h-6zM121 163h12v6h-12zM139 163h18v6h-18zM169 163h6v6h-6zM25 169h42v6h-42zM73 169h12v6h-12zM91 169h6v6h-6zM127 169h48v6h-48z"/></svg>',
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
