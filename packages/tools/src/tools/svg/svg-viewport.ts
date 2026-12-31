import { attributes, mapAttributes, svgSource } from "./svg-source";

function lengthInPixels(raw: string | undefined): number | undefined {
  if (!raw || raw === "auto") return;
  const length =
    /^(\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(px|in|cm|mm|pt|pc|q|em|rem|ex|ch|%)?$/i.exec(
      raw.trim()
    );
  if (!length)
    throw new Error(
      "Specify SVG dimensions in pixels or absolute units, or use a viewBox."
    );
  const value = Number(length[1]);
  if (!Number.isFinite(value) || value <= 0)
    throw new Error("SVG dimensions must be positive.");
  // Font-relative lengths and percentages depend on the containing
  // document. Prefer the intrinsic viewBox when rasterizing in isolation.
  if (/^(?:%|em|rem|ex|ch)$/i.test(length[2] ?? "")) return;
  const factors: Record<string, number> = {
    px: 1,
    in: 96,
    cm: 96 / 2.54,
    mm: 96 / 25.4,
    q: 96 / 101.6,
    pt: 96 / 72,
    pc: 16,
  };
  return value * factors[length[2]?.toLowerCase() ?? "px"]!;
}

export function svgViewport(root: string): { width: number; height: number } {
  const values = attributes(root);
  const width = lengthInPixels(values.get("width"));
  const height = lengthInPixels(values.get("height"));
  const raw = values.get("viewBox");
  if (raw === undefined) return { width: width ?? 300, height: height ?? 150 };
  const fields = raw.trim().split(/\s*,\s*|\s+/);
  const box = fields.map(Number);
  const [, , w, h] = box;
  if (
    box.length !== 4 ||
    fields.some(
      (value) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)
    ) ||
    !box.every(Number.isFinite) ||
    !w ||
    !h ||
    w < 0 ||
    h < 0
  ) {
    throw new Error("Use four viewBox numbers with positive width and height.");
  }
  return {
    width: width ?? (height ? (height * w) / h : w),
    height: height ?? (width ? (width * h) / w : h),
  };
}

export function rasterSource(
  input: string,
  scale = 1
): { svg: string; width: number; height: number } {
  const { svg, root, start } = svgSource(input);
  const viewport = svgViewport(root);
  const width = Math.max(1, Math.round(viewport.width * scale));
  const height = Math.max(1, Math.round(viewport.height * scale));
  if (
    !Number.isFinite(width + height) ||
    width > 32767 ||
    height > 32767 ||
    width * height > 8192 ** 2
  ) {
    throw new Error(
      "The raster image would be too large. Reduce the SVG dimensions or scale."
    );
  }

  // Rasterize at the requested resolution instead of stretching a bitmap.
  // Without a viewBox, introduce one in the original coordinate system.
  const values = attributes(root);
  let extra = ' width="' + width + '" height="' + height + '"';
  if (!values.has("xmlns")) extra += ' xmlns="http://www.w3.org/2000/svg"';
  if (!values.has("viewBox"))
    extra += ' viewBox="0 0 ' + viewport.width + " " + viewport.height + '"';
  const tag = mapAttributes(root, (name, value) =>
    name === "width" || name === "height" ? null : value
  ).replace(/^<svg/, "<svg" + extra);
  return {
    width,
    height,
    svg: svg.slice(0, start) + tag + svg.slice(start + root.length),
  };
}
