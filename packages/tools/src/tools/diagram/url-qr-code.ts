import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { qrCodeGenerator } from "./qr-code-generator";

const inputSchema = z.object({
  url: z.string().min(1).describe("URL to encode as QR code"),
  label: z.string().optional().describe("Optional label for the URL"),
  size: z
    .number()
    .min(100)
    .max(1000)
    .default(200)
    .describe("QR code size in pixels"),
  errorCorrection: z
    .enum(["L", "M", "Q", "H"])
    .default("M")
    .describe("Error correction level"),
});

const outputSchema = z.object({
  output: z.string().describe("QR code as SVG string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  let url = input.url.trim();

  // Add protocol if missing
  if (!url.match(/^[a-zA-Z]+:\/\//)) {
    url = "https://" + url;
  }

  // Basic URL validation
  try {
    new URL(url);
  } catch {
    throw new Error(`Invalid URL: "${input.url}". Please provide a valid URL.`);
  }

  // Generate the QR code SVG using the core QR code generator
  const result = qrCodeGenerator.execute({
    text: url,
    size: input.size,
    errorCorrection: input.errorCorrection,
    darkColor: "#000000",
    lightColor: "#ffffff",
  }) as { output: string };

  // Wrap with label if provided
  if (input.label) {
    const labelSvg = result.output.replace(
      "</svg>",
      `<text x="50%" y="98%" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#333">${escapeXml(input.label)}</text></svg>`
    );
    return { output: labelSvg };
  }

  return { output: result.output };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const urlQrCode = defineTool({
  meta: {
    id: "diagram/url-qr-code",
    name: "URL QR Code",
    description:
      "Free online URL QR code generator — create QR codes from URLs with optional text labels as SVG instantly in your browser. No data is stored. Supports custom size, colors, and error correction levels.",
    category: "diagram",
    subgroup: "QR Codes",
    tier: ToolTier.CLIENT,
    keywords: ["url", "qr", "code", "link", "web"],
    examples: [
      {
        title: "Website QR",
        description: "Generate a QR code for a website URL",
        input: {
          url: "https://github.com",
          label: "GitHub",
          size: 200,
          errorCorrection: "M",
        },
        output:
          '<svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200"><rect width="200" height="200" fill="#ffffff"/><path fill="#000000" d="M25 25h42v6h-42zM79 25h18v6h-18zM103 25h6v6h-6zM121 25h6v6h-6zM133 25h42v6h-42zM25 31h6v6h-6zM61 31h6v6h-6zM79 31h12v6h-12zM109 31h18v6h-18zM133 31h6v6h-6zM169 31h6v6h-6zM25 37h6v6h-6zM37 37h18v6h-18zM61 37h6v6h-6zM73 37h6v6h-6zM91 37h12v6h-12zM109 37h6v6h-6zM121 37h6v6h-6zM133 37h6v6h-6zM145 37h18v6h-18zM169 37h6v6h-6zM25 43h6v6h-6zM37 43h18v6h-18zM61 43h6v6h-6zM73 43h12v6h-12zM91 43h12v6h-12zM133 43h6v6h-6zM145 43h18v6h-18zM169 43h6v6h-6zM25 49h6v6h-6zM37 49h18v6h-18zM61 49h6v6h-6zM73 49h6v6h-6zM91 49h18v6h-18zM121 49h6v6h-6zM133 49h6v6h-6zM145 49h18v6h-18zM169 49h6v6h-6zM25 55h6v6h-6zM61 55h6v6h-6zM73 55h12v6h-12zM91 55h6v6h-6zM103 55h24v6h-24zM133 55h6v6h-6zM169 55h6v6h-6zM25 61h42v6h-42zM73 61h6v6h-6zM85 61h6v6h-6zM97 61h6v6h-6zM109 61h6v6h-6zM121 61h6v6h-6zM133 61h42v6h-42zM73 67h18v6h-18zM103 67h6v6h-6zM25 73h6v6h-6zM37 73h30v6h-30zM91 73h6v6h-6zM109 73h12v6h-12zM133 73h30v6h-30zM31 79h6v6h-6zM49 79h12v6h-12zM67 79h6v6h-6zM85 79h6v6h-6zM97 79h6v6h-6zM121 79h6v6h-6zM139 79h6v6h-6zM163 79h6v6h-6zM25 85h6v6h-6zM61 85h6v6h-6zM73 85h18v6h-18zM115 85h6v6h-6zM139 85h18v6h-18zM163 85h12v6h-12zM31 91h18v6h-18zM79 91h12v6h-12zM109 91h6v6h-6zM121 91h24v6h-24zM169 91h6v6h-6zM25 97h18v6h-18zM49 97h6v6h-6zM61 97h12v6h-12zM79 97h6v6h-6zM91 97h6v6h-6zM127 97h12v6h-12zM145 97h6v6h-6zM157 97h18v6h-18zM25 103h6v6h-6zM97 103h18v6h-18zM127 103h6v6h-6zM139 103h6v6h-6zM151 103h6v6h-6zM163 103h6v6h-6zM25 109h6v6h-6zM37 109h6v6h-6zM55 109h36v6h-36zM103 109h18v6h-18zM127 109h30v6h-30zM163 109h12v6h-12zM25 115h6v6h-6zM43 115h6v6h-6zM67 115h12v6h-12zM85 115h6v6h-6zM97 115h12v6h-12zM133 115h18v6h-18zM169 115h6v6h-6zM25 121h6v6h-6zM49 121h18v6h-18zM79 121h12v6h-12zM97 121h6v6h-6zM109 121h42v6h-42zM157 121h6v6h-6zM73 127h6v6h-6zM85 127h6v6h-6zM115 127h12v6h-12zM145 127h12v6h-12zM25 133h42v6h-42zM91 133h12v6h-12zM121 133h6v6h-6zM133 133h6v6h-6zM145 133h6v6h-6zM157 133h18v6h-18zM25 139h6v6h-6zM61 139h6v6h-6zM73 139h6v6h-6zM91 139h6v6h-6zM109 139h6v6h-6zM121 139h6v6h-6zM145 139h12v6h-12zM25 145h6v6h-6zM37 145h18v6h-18zM61 145h6v6h-6zM73 145h24v6h-24zM115 145h36v6h-36zM157 145h6v6h-6zM169 145h6v6h-6zM25 151h6v6h-6zM37 151h18v6h-18zM61 151h6v6h-6zM73 151h12v6h-12zM97 151h18v6h-18zM127 151h12v6h-12zM145 151h30v6h-30zM25 157h6v6h-6zM37 157h18v6h-18zM61 157h6v6h-6zM73 157h12v6h-12zM103 157h12v6h-12zM151 157h12v6h-12zM169 157h6v6h-6zM25 163h6v6h-6zM61 163h6v6h-6zM97 163h12v6h-12zM121 163h6v6h-6zM139 163h18v6h-18zM169 163h6v6h-6zM25 169h42v6h-42zM73 169h18v6h-18zM97 169h6v6h-6zM109 169h6v6h-6zM133 169h42v6h-42z"/><text x="50%" y="98%" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#333">GitHub</text></svg>',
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
