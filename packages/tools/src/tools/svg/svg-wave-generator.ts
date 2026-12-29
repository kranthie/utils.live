import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  width: z.number().min(100).max(2000).default(1200).describe("Wave width"),
  height: z.number().min(50).max(500).default(150).describe("Wave height"),
  waves: z
    .number()
    .int()
    .min(1)
    .max(10)
    .default(3)
    .describe("Number of wave layers"),
  color: z
    .string()
    .regex(
      /^#?(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/,
      "Use a 3- or 6-digit hex color"
    )
    .default("#4e79a7")
    .describe("Base color (hex)"),
  amplitude: z.number().min(5).max(100).default(30).describe("Wave amplitude"),
  frequency: z
    .number()
    .min(1)
    .max(10)
    .default(2)
    .describe("Number of wave cycles"),
  flip: z.boolean().default(false).describe("Flip wave vertically"),
});

const outputSchema = z.object({
  output: z.string().describe("Wave SVG"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function hexToRgb(hex: string): [number, number, number] {
  hex = hex.replace("#", "");
  if (hex.length === 3) {
    const r = hex.charAt(0);
    const g = hex.charAt(1);
    const b = hex.charAt(2);
    hex = r + r + g + g + b + b;
  }
  return [
    parseInt(hex.substring(0, 2), 16),
    parseInt(hex.substring(2, 4), 16),
    parseInt(hex.substring(4, 6), 16),
  ];
}

function execute(input: Input): Output {
  const { width, height, waves, color, amplitude, frequency, flip } = input;
  const [r, g, b] = hexToRgb(color);

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`;

  const edge = flip ? 0 : height;
  const points = Math.max(100, Math.ceil(frequency * 32));
  for (let w = 0; w < waves; w++) {
    // Composite over the previous same-color layers in equal opacity
    // increments. Only the layer nearest the edge should be opaque.
    const opacity = 1 / (waves - w);
    const depth = waves === 1 ? 0.5 : w / (waves - 1);
    const yOffset = height * (0.28 + 0.44 * depth);
    const phase = depth * Math.PI * 0.65;
    let path = `M 0 ${edge}`;
    for (let i = 0; i <= points; i++) {
      const fraction = i / points;
      const x = fraction * width;
      const wave = Math.sin(fraction * frequency * 2 * Math.PI + phase);
      const y = yOffset + wave * amplitude;
      path += ` L ${x.toFixed(1)} ${(flip ? height - y : y).toFixed(1)}`;
    }
    path += ` L ${width} ${edge} Z`;
    svg += `<path d="${path}" fill="rgb(${r},${g},${b})" fill-opacity="${opacity.toFixed(3)}"/>`;
  }

  svg += "</svg>";
  return { output: svg };
}

export const svgWaveGenerator = defineTool({
  meta: {
    id: "svg/svg-wave-generator",
    name: "SVG Wave Generator",
    description:
      "Free online SVG wave generator — create layered wave patterns for section backgrounds and page dividers instantly in your browser. No data is stored. Supports multiple wave layers, custom colors, amplitude, frequency, and vertical flipping.",
    category: "svg",
    subgroup: "SVG Generators",
    tier: ToolTier.CLIENT,
    keywords: [
      "svg",
      "wave",
      "pattern",
      "decorative",
      "divider",
      "section",
      "hero",
      "landing-page",
      "layered",
      "waves",
    ],
    examples: [
      {
        title: "Three-layer blue wave section background",
        description: "Generate a layered blue wave pattern",
        input: {
          width: 1200,
          height: 150,
          waves: 3,
          color: "#3498DB",
          amplitude: 30,
          frequency: 2,
          flip: false,
        },
        output:
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 150" width="1200" height="150"><path d="M 0 150 L 0.0 42.0 L 12.0 45.8 L 24.0 49.5 L 36.0 53.0 L 48.0 56.5 L 60.0 59.6 L 72.0 62.5 L 84.0 65.1 L 96.0 67.3 L 108.0 69.1 L 120.0 70.5 L 132.0 71.5 L 144.0 71.9 L 156.0 71.9 L 168.0 71.5 L 180.0 70.5 L 192.0 69.1 L 204.0 67.3 L 216.0 65.1 L 228.0 62.5 L 240.0 59.6 L 252.0 56.5 L 264.0 53.0 L 276.0 49.5 L 288.0 45.8 L 300.0 42.0 L 312.0 38.2 L 324.0 34.5 L 336.0 31.0 L 348.0 27.5 L 360.0 24.4 L 372.0 21.5 L 384.0 18.9 L 396.0 16.7 L 408.0 14.9 L 420.0 13.5 L 432.0 12.5 L 444.0 12.1 L 456.0 12.1 L 468.0 12.5 L 480.0 13.5 L 492.0 14.9 L 504.0 16.7 L 516.0 18.9 L 528.0 21.5 L 540.0 24.4 L 552.0 27.5 L 564.0 31.0 L 576.0 34.5 L 588.0 38.2 L 600.0 42.0 L 612.0 45.8 L 624.0 49.5 L 636.0 53.0 L 648.0 56.5 L 660.0 59.6 L 672.0 62.5 L 684.0 65.1 L 696.0 67.3 L 708.0 69.1 L 720.0 70.5 L 732.0 71.5 L 744.0 71.9 L 756.0 71.9 L 768.0 71.5 L 780.0 70.5 L 792.0 69.1 L 804.0 67.3 L 816.0 65.1 L 828.0 62.5 L 840.0 59.6 L 852.0 56.5 L 864.0 53.0 L 876.0 49.5 L 888.0 45.8 L 900.0 42.0 L 912.0 38.2 L 924.0 34.5 L 936.0 31.0 L 948.0 27.5 L 960.0 24.4 L 972.0 21.5 L 984.0 18.9 L 996.0 16.7 L 1008.0 14.9 L 1020.0 13.5 L 1032.0 12.5 L 1044.0 12.1 L 1056.0 12.1 L 1068.0 12.5 L 1080.0 13.5 L 1092.0 14.9 L 1104.0 16.7 L 1116.0 18.9 L 1128.0 21.5 L 1140.0 24.4 L 1152.0 27.5 L 1164.0 31.0 L 1176.0 34.5 L 1188.0 38.2 L 1200.0 42.0 L 1200 150 Z" fill="rgb(52,152,219)" fill-opacity="0.333"/><path d="M 0 150 L 0.0 100.6 L 12.0 102.3 L 24.0 103.7 L 36.0 104.6 L 48.0 105.0 L 60.0 104.9 L 72.0 104.4 L 84.0 103.4 L 96.0 101.9 L 108.0 100.1 L 120.0 97.8 L 132.0 95.2 L 144.0 92.3 L 156.0 89.0 L 168.0 85.6 L 180.0 82.0 L 192.0 78.3 L 204.0 74.5 L 216.0 70.8 L 228.0 67.1 L 240.0 63.5 L 252.0 60.1 L 264.0 57.0 L 276.0 54.1 L 288.0 51.6 L 300.0 49.4 L 312.0 47.7 L 324.0 46.3 L 336.0 45.4 L 348.0 45.0 L 360.0 45.1 L 372.0 45.6 L 384.0 46.6 L 396.0 48.1 L 408.0 49.9 L 420.0 52.2 L 432.0 54.8 L 444.0 57.7 L 456.0 61.0 L 468.0 64.4 L 480.0 68.0 L 492.0 71.7 L 504.0 75.5 L 516.0 79.2 L 528.0 82.9 L 540.0 86.5 L 552.0 89.9 L 564.0 93.0 L 576.0 95.9 L 588.0 98.4 L 600.0 100.6 L 612.0 102.3 L 624.0 103.7 L 636.0 104.6 L 648.0 105.0 L 660.0 104.9 L 672.0 104.4 L 684.0 103.4 L 696.0 101.9 L 708.0 100.1 L 720.0 97.8 L 732.0 95.2 L 744.0 92.3 L 756.0 89.0 L 768.0 85.6 L 780.0 82.0 L 792.0 78.3 L 804.0 74.5 L 816.0 70.8 L 828.0 67.1 L 840.0 63.5 L 852.0 60.1 L 864.0 57.0 L 876.0 54.1 L 888.0 51.6 L 900.0 49.4 L 912.0 47.7 L 924.0 46.3 L 936.0 45.4 L 948.0 45.0 L 960.0 45.1 L 972.0 45.6 L 984.0 46.6 L 996.0 48.1 L 1008.0 49.9 L 1020.0 52.2 L 1032.0 54.8 L 1044.0 57.7 L 1056.0 61.0 L 1068.0 64.4 L 1080.0 68.0 L 1092.0 71.7 L 1104.0 75.5 L 1116.0 79.2 L 1128.0 82.9 L 1140.0 86.5 L 1152.0 89.9 L 1164.0 93.0 L 1176.0 95.9 L 1188.0 98.4 L 1200.0 100.6 L 1200 150 Z" fill="rgb(52,152,219)" fill-opacity="0.500"/><path d="M 0 150 L 0.0 134.7 L 12.0 132.8 L 24.0 130.5 L 36.0 127.8 L 48.0 124.9 L 60.0 121.6 L 72.0 118.2 L 84.0 114.5 L 96.0 110.8 L 108.0 107.1 L 120.0 103.3 L 132.0 99.6 L 144.0 96.1 L 156.0 92.7 L 168.0 89.6 L 180.0 86.8 L 192.0 84.3 L 204.0 82.2 L 216.0 80.5 L 228.0 79.2 L 240.0 78.4 L 252.0 78.0 L 264.0 78.1 L 276.0 78.7 L 288.0 79.8 L 300.0 81.3 L 312.0 83.2 L 324.0 85.5 L 336.0 88.2 L 348.0 91.1 L 360.0 94.4 L 372.0 97.8 L 384.0 101.5 L 396.0 105.2 L 408.0 108.9 L 420.0 112.7 L 432.0 116.4 L 444.0 119.9 L 456.0 123.3 L 468.0 126.4 L 480.0 129.2 L 492.0 131.7 L 504.0 133.8 L 516.0 135.5 L 528.0 136.8 L 540.0 137.6 L 552.0 138.0 L 564.0 137.9 L 576.0 137.3 L 588.0 136.2 L 600.0 134.7 L 612.0 132.8 L 624.0 130.5 L 636.0 127.8 L 648.0 124.9 L 660.0 121.6 L 672.0 118.2 L 684.0 114.5 L 696.0 110.8 L 708.0 107.1 L 720.0 103.3 L 732.0 99.6 L 744.0 96.1 L 756.0 92.7 L 768.0 89.6 L 780.0 86.8 L 792.0 84.3 L 804.0 82.2 L 816.0 80.5 L 828.0 79.2 L 840.0 78.4 L 852.0 78.0 L 864.0 78.1 L 876.0 78.7 L 888.0 79.8 L 900.0 81.3 L 912.0 83.2 L 924.0 85.5 L 936.0 88.2 L 948.0 91.1 L 960.0 94.4 L 972.0 97.8 L 984.0 101.5 L 996.0 105.2 L 1008.0 108.9 L 1020.0 112.7 L 1032.0 116.4 L 1044.0 119.9 L 1056.0 123.3 L 1068.0 126.4 L 1080.0 129.2 L 1092.0 131.7 L 1104.0 133.8 L 1116.0 135.5 L 1128.0 136.8 L 1140.0 137.6 L 1152.0 138.0 L 1164.0 137.9 L 1176.0 137.3 L 1188.0 136.2 L 1200.0 134.7 L 1200 150 Z" fill="rgb(52,152,219)" fill-opacity="1.000"/></svg>',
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
