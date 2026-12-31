import { markdownContent } from "./document-lines";
import { z } from "zod";
import { marked, type Tokens } from "marked";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown content to extract images from"),
});

const imageSchema = z.object({
  src: z.string().describe("Image source URL"),
  alt: z.string().describe("Alt text"),
  title: z.string().nullable().describe("Image title (if present)"),
});

const outputSchema = z.object({
  images: z.array(imageSchema).describe("Array of extracted images"),
  count: z.number().describe("Total number of images found"),
  uniqueSrcs: z.array(z.string()).describe("Unique image sources"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

interface Image {
  src: string;
  alt: string;
  title: string | null;
}

/**
 * Extract all images from markdown content.
 */
function extractImages(markdown: string): Image[] {
  const images: Image[] = [];

  void marked.walkTokens(marked.lexer(markdownContent(markdown)), (token) => {
    if (token.type === "image") {
      const image = token as Tokens.Image;
      images.push({
        alt: image.text,
        src: image.href,
        title: image.title ?? null,
      });
    } else if (token.type === "html") {
      // Read attributes by name so alt and title can appear on either side of src.
      const visible = token.raw.replace(
        /<!--[\s\S]*?(?:-->|$)|<(script|style|textarea)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,
        ""
      );
      for (const tag of visible.matchAll(
        /<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi
      )) {
        const attributes = new Map<string, string>();
        for (const attr of tag[0].matchAll(
          /\s+([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g
        )) {
          attributes.set(
            attr[1]!.toLowerCase(),
            attr[2] ?? attr[3] ?? attr[4] ?? ""
          );
        }
        const src = attributes.get("src");
        if (src)
          images.push({
            src,
            alt: attributes.get("alt") ?? "",
            title: attributes.get("title") ?? null,
          });
      }
    }
  });

  return images;
}

/**
 * Extracts all images from Markdown content.
 */
function execute(input: Input): Output {
  const images = extractImages(input.input);

  const srcs = images.map((img) => img.src);
  const uniqueSrcs = [...new Set(srcs)];

  return {
    images,
    count: images.length,
    uniqueSrcs,
  };
}

/**
 * Markdown Image Extractor tool.
 * Extracts all images from Markdown content.
 */
export const markdownImageExtractor = defineTool({
  meta: {
    id: "markdown/image-extractor",
    name: "Markdown Image Extractor",
    description:
      "Free online Markdown image extractor — find and list all image references including inline images, reference images, and HTML img tags from Markdown documents instantly in your browser. No data is stored. Reports alt text, source URLs, and unique image sources.",
    category: "markdown",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["markdown", "image", "extract", "img", "src", "alt"],
    examples: [
      {
        title: "Extract images from Markdown",
        description: "Find all image references in a Markdown document",
        input:
          "# My Post\n\n![Logo](https://example.com/logo.png)\n\nText with ![icon](./icon.svg).",
        output:
          '{\n  "images": [\n    {\n      "alt": "Logo",\n      "src": "https://example.com/logo.png",\n      "title": null\n    },\n    {\n      "alt": "icon",\n      "src": "./icon.svg",\n      "title": null\n    }\n  ],\n  "count": 2,\n  "uniqueSrcs": [\n    "https://example.com/logo.png",\n    "./icon.svg"\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
