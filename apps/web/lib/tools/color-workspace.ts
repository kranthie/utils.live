import {
  cmykToRgb,
  CSS_COLORS,
  hslToRgb,
  parseCmyk,
  parseColorInput,
  parseHex,
  parseHsl,
  parseRgb,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
  type RGB,
} from "@utils-live/tools/color-utils";

export function colorModel(
  toolId: string
): "name" | "RGB" | "HSL" | "CMYK" | "HEX" | "color" {
  if (toolId === "color/color-name-to-hex") return "name";
  if (toolId.startsWith("color/rgb-to-")) return "RGB";
  if (toolId.startsWith("color/hsl-to-")) return "HSL";
  if (toolId.startsWith("color/cmyk-to-")) return "CMYK";
  if (toolId.startsWith("color/hex-to-")) return "HEX";
  return "color";
}

export function readColor(toolId: string, text: string): RGB | undefined {
  try {
    switch (colorModel(toolId)) {
      case "name":
        return parseHex(CSS_COLORS[text.trim().toLowerCase()] ?? "");
      case "HEX":
        return parseHex(text);
      case "RGB":
        return parseRgb(text);
      case "HSL":
        return hslToRgb(parseHsl(text));
      case "CMYK":
        return cmykToRgb(parseCmyk(text));
      default:
        return parseColorInput(text);
    }
  } catch {
    // Partial keyboard input stays intact. The tool supplies validation.
    return;
  }
}

const short = (x: number): number => +x.toFixed(3);
export function writeColor(toolId: string, rgb: RGB): string {
  switch (colorModel(toolId)) {
    case "RGB":
      return "rgb(" + [rgb.r, rgb.g, rgb.b].join(", ") + ")";
    case "HSL": {
      const { h, s, l } = rgbToHsl(rgb);
      return (
        "hsl(" +
        short(h) +
        ", " +
        short(s * 100) +
        "%, " +
        short(l * 100) +
        "%)"
      );
    }
    case "CMYK": {
      const { c, m, y, k } = rgbToCmyk(rgb);
      return (
        "cmyk(" + [c, m, y, k].map((v) => short(v * 100) + "%").join(", ") + ")"
      );
    }
    default:
      return rgbToHex(rgb);
  }
}

export interface ColorStop {
  hex: string;
  value: string;
  label?: string;
}
export interface ColorStrip {
  colors: ColorStop[];
  gradient?: string;
}

// Only the known, opaque color formats produced by these tools are paint.
// Never use a free-form report or user-provided CSS for a background.
export function readStrip(report: string): ColorStrip | undefined {
  const lines = report.trim().split("\n");
  const gradient =
    /^CSS: ((?:linear-gradient\((?:to (?:right|left|bottom|top)|45deg|135deg)|radial-gradient\(circle)(?:, #[\dA-F]{6}){2,20}\))$/i.exec(
      lines[0] ?? ""
    )?.[1];
  const rows = gradient
    ? lines.slice(3)
    : lines.filter(Boolean).flatMap((line) => line.split(" -> "));
  const colors: ColorStop[] = [];
  for (const row of rows) {
    const match =
      /^(?:([^:]{1,60}):\s*)?(#[\da-f]{6}|(?:rgb|hsl)\([\d%,. ]+\))$/i.exec(
        row.trim()
      );
    if (!match?.[2]) return;
    const rgb = readColor("", match[2]);
    if (!rgb) return;
    colors.push({ hex: rgbToHex(rgb), value: match[2], label: match[1] });
  }
  if (colors.length) return { colors, gradient };
}

export function asCssVariables(colors: ColorStop[]): string {
  return (
    ":root {\n" +
    colors
      .map(
        (stop, index) => "  --color-" + (index + 1) + ": " + stop.value + ";"
      )
      .join("\n") +
    "\n}"
  );
}
