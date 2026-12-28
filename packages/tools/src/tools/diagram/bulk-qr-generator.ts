import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { qrCodeGenerator } from "./qr-code-generator";

const inputSchema = z.object({
  items: z
    .array(
      z.object({
        text: z.string().min(1).describe("Text to encode"),
        label: z.string().optional().describe("Label for this QR code"),
      })
    )
    .min(1)
    .max(50)
    .describe("Items to generate QR codes for"),
  size: z
    .number()
    .min(100)
    .max(500)
    .default(150)
    .describe("QR code size in pixels"),
  errorCorrection: z
    .enum(["L", "M", "Q", "H"])
    .default("M")
    .describe("Error correction level"),
});

const outputSchema = z.object({
  output: z.string().describe("HTML containing multiple QR code SVGs"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function execute(input: Input): Output {
  const qrCodes: string[] = [];

  for (let i = 0; i < input.items.length; i++) {
    const item = input.items[i]!;
    const label = item.label ?? `QR #${i + 1}`;

    // Generate QR code SVG for each item
    const result = qrCodeGenerator.execute({
      text: item.text,
      size: input.size,
      errorCorrection: input.errorCorrection,
      darkColor: "#000000",
      lightColor: "#ffffff",
    }) as { output: string };

    qrCodes.push(
      `<div style="display:inline-block;text-align:center;margin:8px;vertical-align:top;">` +
        result.output +
        `<div style="margin-top:4px;font-family:sans-serif;font-size:12px;color:#333;">${escapeHtml(label)}</div>` +
        `</div>`
    );
  }

  const html =
    `<div style="display:flex;flex-wrap:wrap;gap:8px;">` +
    qrCodes.join("") +
    `</div>`;

  return { output: html };
}

export const bulkQrGenerator = defineTool({
  meta: {
    id: "diagram/bulk-qr-generator",
    name: "Bulk QR Generator",
    description:
      "Free online bulk QR code generator — create multiple QR codes at once as an HTML grid from a list of text items instantly in your browser. No data is stored. Supports custom labels, sizes, and error correction levels.",
    category: "diagram",
    subgroup: "QR Codes",
    tier: ToolTier.CLIENT,
    keywords: ["qr", "bulk", "batch", "multiple", "generate"],
    examples: [
      {
        title: "Multiple URLs",
        description: "Generate QR codes for multiple URLs at once",
        input: {
          items: [
            { text: "https://example.com", label: "Example" },
            { text: "https://github.com", label: "GitHub" },
          ],
          size: 150,
          errorCorrection: "M",
        },
        output:
          '<div style="display:flex;flex-wrap:wrap;gap:8px;"><div style="display:inline-block;text-align:center;margin:8px;vertical-align:top;"><svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150" width="150" height="150"><rect width="150" height="150" fill="#ffffff"/><path fill="#000000" d="M25 25h28v4h-28zM69 25h12v4h-12zM89 25h4v4h-4zM97 25h28v4h-28zM25 29h4v4h-4zM49 29h4v4h-4zM65 29h4v4h-4zM77 29h16v4h-16zM97 29h4v4h-4zM121 29h4v4h-4zM25 33h4v4h-4zM33 33h12v4h-12zM49 33h4v4h-4zM57 33h8v4h-8zM69 33h4v4h-4zM81 33h4v4h-4zM97 33h4v4h-4zM105 33h12v4h-12zM121 33h4v4h-4zM25 37h4v4h-4zM33 37h12v4h-12zM49 37h4v4h-4zM57 37h4v4h-4zM77 37h12v4h-12zM97 37h4v4h-4zM105 37h12v4h-12zM121 37h4v4h-4zM25 41h4v4h-4zM33 41h12v4h-12zM49 41h4v4h-4zM57 41h12v4h-12zM77 41h4v4h-4zM89 41h4v4h-4zM97 41h4v4h-4zM105 41h12v4h-12zM121 41h4v4h-4zM25 45h4v4h-4zM49 45h4v4h-4zM57 45h4v4h-4zM69 45h4v4h-4zM81 45h8v4h-8zM97 45h4v4h-4zM121 45h4v4h-4zM25 49h28v4h-28zM57 49h4v4h-4zM65 49h4v4h-4zM73 49h4v4h-4zM81 49h4v4h-4zM89 49h4v4h-4zM97 49h28v4h-28zM57 53h4v4h-4zM81 53h4v4h-4zM89 53h4v4h-4zM25 57h4v4h-4zM33 57h20v4h-20zM73 57h4v4h-4zM97 57h20v4h-20zM29 61h4v4h-4zM41 61h8v4h-8zM57 61h4v4h-4zM65 61h8v4h-8zM77 61h4v4h-4zM93 61h4v4h-4zM101 61h4v4h-4zM117 61h4v4h-4zM25 65h20v4h-20zM49 65h4v4h-4zM57 65h8v4h-8zM77 65h16v4h-16zM101 65h4v4h-4zM109 65h4v4h-4zM117 65h8v4h-8zM25 69h8v4h-8zM37 69h12v4h-12zM57 69h4v4h-4zM65 69h8v4h-8zM77 69h4v4h-4zM85 69h8v4h-8zM97 69h8v4h-8zM121 69h4v4h-4zM29 73h12v4h-12zM49 73h4v4h-4zM69 73h8v4h-8zM81 73h8v4h-8zM93 73h8v4h-8zM105 73h4v4h-4zM113 73h12v4h-12zM25 77h20v4h-20zM57 77h4v4h-4zM65 77h4v4h-4zM89 77h4v4h-4zM101 77h4v4h-4zM109 77h4v4h-4zM117 77h4v4h-4zM25 81h4v4h-4zM49 81h8v4h-8zM65 81h12v4h-12zM85 81h4v4h-4zM97 81h16v4h-16zM117 81h8v4h-8zM25 85h4v4h-4zM37 85h4v4h-4zM53 85h4v4h-4zM69 85h4v4h-4zM81 85h28v4h-28zM121 85h4v4h-4zM25 89h4v4h-4zM33 89h4v4h-4zM45 89h8v4h-8zM57 89h16v4h-16zM89 89h20v4h-20zM113 89h4v4h-4zM57 93h8v4h-8zM73 93h20v4h-20zM105 93h8v4h-8zM25 97h28v4h-28zM77 97h8v4h-8zM89 97h4v4h-4zM97 97h4v4h-4zM105 97h4v4h-4zM113 97h12v4h-12zM25 101h4v4h-4zM49 101h4v4h-4zM57 101h8v4h-8zM73 101h8v4h-8zM89 101h4v4h-4zM105 101h8v4h-8zM117 101h4v4h-4zM25 105h4v4h-4zM33 105h12v4h-12zM49 105h4v4h-4zM57 105h12v4h-12zM73 105h4v4h-4zM81 105h28v4h-28zM113 105h4v4h-4zM121 105h4v4h-4zM25 109h4v4h-4zM33 109h12v4h-12zM49 109h4v4h-4zM57 109h4v4h-4zM85 109h4v4h-4zM93 109h8v4h-8zM105 109h20v4h-20zM25 113h4v4h-4zM33 113h12v4h-12zM49 113h4v4h-4zM57 113h20v4h-20zM85 113h4v4h-4zM109 113h8v4h-8zM121 113h4v4h-4zM25 117h4v4h-4zM49 117h4v4h-4zM69 117h4v4h-4zM81 117h4v4h-4zM89 117h8v4h-8zM101 117h12v4h-12zM121 117h4v4h-4zM25 121h28v4h-28zM57 121h8v4h-8zM69 121h4v4h-4zM93 121h32v4h-32z"/></svg><div style="margin-top:4px;font-family:sans-serif;font-size:12px;color:#333;">Example</div></div><div style="display:inline-block;text-align:center;margin:8px;vertical-align:top;"><svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150" width="150" height="150"><rect width="150" height="150" fill="#ffffff"/><path fill="#000000" d="M25 25h28v4h-28zM61 25h12v4h-12zM77 25h4v4h-4zM89 25h4v4h-4zM97 25h28v4h-28zM25 29h4v4h-4zM49 29h4v4h-4zM61 29h8v4h-8zM81 29h12v4h-12zM97 29h4v4h-4zM121 29h4v4h-4zM25 33h4v4h-4zM33 33h12v4h-12zM49 33h4v4h-4zM57 33h4v4h-4zM69 33h8v4h-8zM81 33h4v4h-4zM89 33h4v4h-4zM97 33h4v4h-4zM105 33h12v4h-12zM121 33h4v4h-4zM25 37h4v4h-4zM33 37h12v4h-12zM49 37h4v4h-4zM57 37h8v4h-8zM69 37h8v4h-8zM97 37h4v4h-4zM105 37h12v4h-12zM121 37h4v4h-4zM25 41h4v4h-4zM33 41h12v4h-12zM49 41h4v4h-4zM57 41h4v4h-4zM69 41h12v4h-12zM89 41h4v4h-4zM97 41h4v4h-4zM105 41h12v4h-12zM121 41h4v4h-4zM25 45h4v4h-4zM49 45h4v4h-4zM57 45h8v4h-8zM69 45h4v4h-4zM77 45h16v4h-16zM97 45h4v4h-4zM121 45h4v4h-4zM25 49h28v4h-28zM57 49h4v4h-4zM65 49h4v4h-4zM73 49h4v4h-4zM81 49h4v4h-4zM89 49h4v4h-4zM97 49h28v4h-28zM57 53h12v4h-12zM77 53h4v4h-4zM25 57h4v4h-4zM33 57h20v4h-20zM69 57h4v4h-4zM81 57h8v4h-8zM97 57h20v4h-20zM29 61h4v4h-4zM41 61h8v4h-8zM53 61h4v4h-4zM65 61h4v4h-4zM73 61h4v4h-4zM89 61h4v4h-4zM101 61h4v4h-4zM117 61h4v4h-4zM25 65h4v4h-4zM49 65h4v4h-4zM57 65h12v4h-12zM85 65h4v4h-4zM101 65h12v4h-12zM117 65h8v4h-8zM29 69h12v4h-12zM61 69h8v4h-8zM81 69h4v4h-4zM89 69h16v4h-16zM121 69h4v4h-4zM25 73h12v4h-12zM41 73h4v4h-4zM49 73h8v4h-8zM61 73h4v4h-4zM69 73h4v4h-4zM93 73h8v4h-8zM105 73h4v4h-4zM113 73h12v4h-12zM25 77h4v4h-4zM73 77h12v4h-12zM93 77h4v4h-4zM101 77h4v4h-4zM109 77h4v4h-4zM117 77h4v4h-4zM25 81h4v4h-4zM33 81h4v4h-4zM45 81h24v4h-24zM77 81h12v4h-12zM93 81h20v4h-20zM117 81h8v4h-8zM25 85h4v4h-4zM37 85h4v4h-4zM53 85h8v4h-8zM65 85h4v4h-4zM73 85h8v4h-8zM97 85h12v4h-12zM121 85h4v4h-4zM25 89h4v4h-4zM41 89h12v4h-12zM61 89h8v4h-8zM73 89h4v4h-4zM81 89h28v4h-28zM113 89h4v4h-4zM57 93h4v4h-4zM65 93h4v4h-4zM85 93h8v4h-8zM105 93h8v4h-8zM25 97h28v4h-28zM69 97h8v4h-8zM89 97h4v4h-4zM97 97h4v4h-4zM105 97h4v4h-4zM113 97h12v4h-12zM25 101h4v4h-4zM49 101h4v4h-4zM57 101h4v4h-4zM69 101h4v4h-4zM81 101h4v4h-4zM89 101h4v4h-4zM105 101h8v4h-8zM25 105h4v4h-4zM33 105h12v4h-12zM49 105h4v4h-4zM57 105h16v4h-16zM85 105h24v4h-24zM113 105h4v4h-4zM121 105h4v4h-4zM25 109h4v4h-4zM33 109h12v4h-12zM49 109h4v4h-4zM57 109h8v4h-8zM73 109h12v4h-12zM93 109h8v4h-8zM105 109h20v4h-20zM25 113h4v4h-4zM33 113h12v4h-12zM49 113h4v4h-4zM57 113h8v4h-8zM77 113h8v4h-8zM109 113h8v4h-8zM121 113h4v4h-4zM25 117h4v4h-4zM49 117h4v4h-4zM73 117h8v4h-8zM89 117h4v4h-4zM101 117h12v4h-12zM121 117h4v4h-4zM25 121h28v4h-28zM57 121h12v4h-12zM73 121h4v4h-4zM81 121h4v4h-4zM97 121h28v4h-28z"/></svg><div style="margin-top:4px;font-family:sans-serif;font-size:12px;color:#333;">GitHub</div></div></div>',
      },
    ],
    ui: {
      outputRenderer: "html",
    },
  },
  inputSchema,
  outputSchema,
  execute,
});
