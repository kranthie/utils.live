import {
  isPaint,
  localName,
  mapAttributes,
  svgSource,
  svgTokens,
} from "./svg-source";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("SVG source code"),
});

const optionsSchema = z.object({
  fromColor: z.string().describe("Color to find (hex, rgb, or named color)"),
  toColor: z.string().describe("Replacement color (hex, rgb, or named color)"),
  replaceAll: z
    .boolean()
    .default(true)
    .describe("Replace all occurrences of the color"),
});

const outputSchema = z.object({
  output: z.string().describe("SVG with replaced colors"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

async function execute(input: Input, options?: Options): Promise<Output> {
  const { svg } = svgSource(input.input);
  const from = options?.fromColor.trim().toLowerCase();
  const to = options?.toColor.trim();
  if (!from || !to)
    throw new Error("Enter both a source and a replacement color.");
  const css = await import("css-tree");
  for (const value of [from, to]) {
    if (
      /[<>&;"'\\]/.test(value) ||
      (value.toLowerCase() !== "none" &&
        css.lexer.matchType("color", value).error)
    ) {
      throw new Error("Enter a CSS color or none for each paint value.");
    }
  }
  let changed = false;
  const paint = (value: string): string => {
    if (changed && options?.replaceAll === false) return value;
    if (value.trim().toLowerCase() !== from) return value;
    changed = true;
    return value.replace(value.trim(), () => to);
  };
  const style = (
    source: string,
    context: "stylesheet" | "declarationList"
  ): string => {
    // Work on declaration values, never selectors, comments, IDs or strings.
    const tree = css.parse(source, { context, positions: true });
    let output = "";
    let offset = 0;
    css.walk(tree, {
      visit: "Declaration",
      enter(node) {
        const loc = node.value.loc;
        if (!loc || !isPaint(node.property)) return;
        const start = loc.start.offset;
        const end = loc.end.offset;
        output += source.slice(offset, start) + paint(source.slice(start, end));
        offset = end;
      },
    });
    return output + source.slice(offset);
  };

  let output = "";
  let inStyle = false;
  for (const { kind, name, raw } of svgTokens(svg)) {
    if (localName(name) === "style") inStyle = kind === "start";
    if (inStyle && kind === "text") {
      output += style(raw, "stylesheet");
    } else if (inStyle && kind === "other" && raw.startsWith("<![CDATA[")) {
      // Preserve the XML boundary. Only CSS inside the wrapper may change.
      output += "<![CDATA[" + style(raw.slice(9, -3), "stylesheet") + "]]>";
    } else if (kind === "start" || kind === "empty") {
      output += mapAttributes(raw, (key, value) => {
        if (key === "style") return style(value, "declarationList");
        return isPaint(key) ? paint(value) : value;
      });
    } else output += raw;
  }
  return { output };
}

export const svgColorChanger = defineTool({
  meta: {
    id: "svg/svg-color-changer",
    name: "SVG Color Changer",
    description:
      "Free online SVG color changer — find and replace colors in SVG source code instantly in your browser. No data is stored. Supports hex, RGB, and named colors with case-insensitive matching.",
    category: "svg",
    subgroup: "SVG Operations",
    tier: ToolTier.CLIENT,
    keywords: [
      "svg",
      "color",
      "change",
      "replace",
      "fill",
      "stroke",
      "find",
      "hex",
      "rgb",
      "theme",
      "rebrand",
    ],
    examples: [
      {
        title: "Recolor circle from red to blue",
        description: "Replace red with blue in an SVG",
        input:
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="#FF0000"/></svg>',
        options: { fromColor: "#FF0000", toColor: "#3498DB" },
        output:
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="#3498DB"/></svg>',
      },
    ],
    ui: {
      inputLanguage: "xml",
      outputLanguage: "xml",
    },
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
