import { attributes, svgSource, svgTokens, mapAttributes } from "./svg-source";
import { svgViewport } from "./svg-viewport";
import { escapeAttribute } from "../../core/svg-attribute";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  icons: z
    .array(
      z.object({
        id: z.string().describe("Symbol ID for this icon"),
        svg: z.string().describe("SVG source for this icon"),
      })
    )
    .min(1)
    .describe("SVG icons to combine into sprite"),
});

const outputSchema = z.object({
  output: z.string().describe("SVG sprite with symbol elements"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const xmlEntities = new Map([
  ["amp", "&"],
  ["apos", "'"],
  ["quot", '"'],
  ["lt", "<"],
  ["gt", ">"],
]);

// Compare the ID that the XML reader will see. Decode references once
// for comparison alone, leaving the original definition and its uses intact.
function definitionId(raw: string): string {
  return raw.replace(
    /&(amp|apos|quot|lt|gt|#x[\da-fA-F]+|#\d+);/g,
    (_match, ref: string) => {
      if (ref[0] !== "#") return xmlEntities.get(ref)!;
      const point =
        ref[1] === "x"
          ? Number.parseInt(ref.slice(2), 16)
          : Number(ref.slice(1));
      if (
        !Number.isFinite(point) ||
        point > 0x10ffff ||
        (point >= 0xd800 && point <= 0xdfff) ||
        point === 0
      )
        throw new Error("Invalid character reference in SVG ID.");
      return String.fromCodePoint(point);
    }
  );
}

function execute(input: Input): Output {
  const symbols: string[] = [];

  const ids = new Set<string>();
  function reserve(id: string): void {
    if (ids.has(id)) {
      throw new Error(
        "Duplicate SVG ID " +
          id +
          ". Give each symbol and nested definition a unique ID and update its references."
      );
    }
    ids.add(id);
  }

  for (const icon of input.icons) {
    if (!icon.id || /\s/.test(icon.id)) {
      throw new Error("Each symbol needs a nonempty ID without spaces.");
    }
    reserve(icon.id);
    const { svg, root, start, end } = svgSource(icon.svg);
    const attrs = attributes(root);
    const { width, height } = svgViewport(root);
    let viewBox = attrs.get("viewBox");
    if (!viewBox) {
      viewBox =
        attrs.has("width") || attrs.has("height")
          ? "0 0 " + width + " " + height
          : "0 0 24 24";
    }
    const inner = svg.slice(start + root.length, end).trim();
    for (const token of svgTokens(inner)) {
      if (token.kind !== "empty" && token.kind !== "start") continue;
      const id = attributes(token.raw).get("id");
      if (id) reserve(definitionId(id));
    }

    // Carry inherited presentation attributes and namespace declarations
    // through to the symbol without copying the outer viewport dimensions.
    const retained = mapAttributes(root, (name, value) =>
      ["xmlns", "width", "height", "viewBox", "id"].includes(name)
        ? null
        : value
    )
      .slice(4)
      .replace(/\/?>$/, "")
      .trim();

    symbols.push(
      '  <symbol id="' +
        escapeAttribute(icon.id) +
        '" viewBox="' +
        viewBox +
        '"' +
        (retained ? " " + retained : "") +
        ">\n    " +
        inner +
        "\n  </symbol>"
    );
  }

  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none;">
${symbols.join("\n")}
</svg>`;

  // XML comments cannot contain two consecutive hyphens. Encode the
  // second one in the usage URL and leave the actual symbol ID intact.
  const usage = input.icons
    .map(
      (icon) =>
        `<!-- <svg><use href="#${encodeURIComponent(icon.id).replaceAll("--", "-%2D")}"/></svg> -->`
    )
    .join("\n");

  return {
    output: `${sprite}\n\n<!-- Usage examples: -->\n${usage}`,
  };
}

export const svgSpriteGenerator = defineTool({
  meta: {
    id: "svg/svg-sprite-generator",
    name: "SVG Sprite Generator",
    description:
      "Free online SVG sprite generator — combine multiple SVG icons into a single sprite sheet with symbol elements instantly in your browser. No data is stored. Generates use-tag references for each icon.",
    category: "svg",
    subgroup: "SVG Operations",
    tier: ToolTier.CLIENT,
    keywords: [
      "svg",
      "sprite",
      "symbol",
      "icons",
      "combine",
      "sheet",
      "bundle",
      "use-tag",
      "inline",
    ],
    examples: [
      {
        title: "Combine circle and square icons into sprite",
        description: "Combine two SVG icons into a single sprite sheet",
        input: {
          icons: [
            {
              id: "circle",
              svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>',
            },
            {
              id: "square",
              svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20"/></svg>',
            },
          ],
        },
        output:
          '<svg xmlns="http://www.w3.org/2000/svg" style="display:none;">\n  <symbol id="circle" viewBox="0 0 24 24">\n    <circle cx="12" cy="12" r="10"/>\n  </symbol>\n  <symbol id="square" viewBox="0 0 24 24">\n    <rect x="2" y="2" width="20" height="20"/>\n  </symbol>\n</svg>\n\n<!-- Usage examples: -->\n<!-- <svg><use href="#circle"/></svg> -->\n<!-- <svg><use href="#square"/></svg> -->',
      },
    ],
    ui: {
      outputLanguage: "xml",
    },
  },
  inputSchema,
  outputSchema,
  execute,
});
