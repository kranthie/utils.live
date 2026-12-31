import { encodedSvgUri } from "./svg-source";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("SVG source code"),
});

const outputSchema = z.object({
  output: z.string().describe("URL-encoded SVG data URI"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  return { output: encodedSvgUri(input.input) };
}

export const svgToDataUri = defineTool({
  meta: {
    id: "svg/svg-to-data-uri",
    name: "SVG to Data URI",
    description:
      "Encode an SVG as a data URI for image sources or CSS. Preserve text spacing, Unicode characters, quotes and percent signs when the URI is decoded.",
    category: "svg",
    subgroup: "SVG Operations",
    tier: ToolTier.CLIENT,
    keywords: [
      "svg",
      "data-uri",
      "url",
      "encode",
      "embed",
      "percent-encode",
      "inline",
      "img-src",
    ],
    examples: [
      {
        title: "URL-encode blue rectangle as data URI",
        description: "Convert an SVG rectangle to a URL-encoded data URI",
        input:
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#3498DB"/></svg>',
        output:
          "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22100%22%20height%3D%22100%22%3E%3Crect%20width%3D%22100%22%20height%3D%22100%22%20fill%3D%22%233498DB%22%2F%3E%3C%2Fsvg%3E",
      },
    ],
    ui: {
      inputLanguage: "xml",
    },
  },
  inputSchema,
  outputSchema,
  execute,
});
