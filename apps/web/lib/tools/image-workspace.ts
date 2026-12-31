import { rawImageUrl } from "@utils-live/tools/image-data";

export interface Pixels {
  width: number;
  height: number;
}
export interface Point {
  x: number;
  y: number;
}
export interface ImageAnalysis {
  original?: string;
  changedPixels?: number;
  totalPixels?: number;
  bins?: [number, number, number][];
}

// Support local files and raw base64 without turning text into a network
// request. The clipboard, preview and download all use the same bytes.
const dataHeader =
  /^data:image\/(png|jpe?g|gif|webp|avif|bmp|svg\+xml|x-icon)(?:;charset=[\w-]+)?;base64,/i;
export function localImage(value: string): string | undefined {
  const text = value.trim();
  if (!text) return;
  const header = dataHeader.exec(text)?.[0];
  const body = text.slice(header?.length ?? 0);
  if (!body || /[^A-Za-z0-9+/\s=]/.test(body)) return;
  return header ? text : rawImageUrl(text);
}

export function pictureFormat(src: string): string {
  const format = dataHeader.exec(src)?.[1]?.toLowerCase();
  if (format === "svg+xml") return "svg";
  if (format === "x-icon") return "ico";
  return format ?? "png";
}

export function imageBytes(src: string): number {
  const data = src.slice(src.indexOf(",") + 1).replace(/\s/g, "");
  return Math.max(
    0,
    Math.floor((data.length * 3) / 4) -
      (data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0)
  );
}

export function fileKind(
  file: Pick<File, "name" | "type">,
  types: string[]
): string | undefined {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const formats: Record<string, string> = {
    png: "png",
    jpg: "jpeg",
    jpeg: "jpeg",
    gif: "gif",
    webp: "webp",
    svg: "svg+xml",
    avif: "avif",
    bmp: "bmp",
  };
  const kind =
    file.type.toLowerCase() ||
    (Object.hasOwn(formats, ext) ? "image/" + formats[ext] : "");
  if (!dataHeader.test("data:" + kind + ";base64,")) return;
  return !types.length ||
    types.some(
      (v) => v === kind || v === "image/*" || (!file.type && v === "." + ext)
    )
    ? kind
    : undefined;
}

export function clampPoint({ x, y }: Point, size: Pixels): Point {
  return {
    x: Math.min(size.width - 1, Math.max(0, Math.floor(x))),
    y: Math.min(size.height - 1, Math.max(0, Math.floor(y))),
  };
}

export function projectedPixel(
  point: Point,
  rect: Pixels & { left: number; top: number },
  size: Pixels
): Point {
  return clampPoint(
    {
      x: ((point.x - rect.left) / rect.width) * size.width,
      y: ((point.y - rect.top) / rect.height) * size.height,
    },
    size
  );
}

export const imageReports = [
  "image/image-info",
  "image/color-picker-from-image",
  "image/dominant-colors",
  "image/image-histogram",
  "image/exif-reader",
];

export function analysisFor(
  id: string,
  data: Record<string, unknown>
): ImageAnalysis | undefined {
  if (
    id === "image/image-diff" &&
    typeof data.totalPixels === "number" &&
    typeof data.changedPixels === "number" &&
    typeof data.original === "string"
  ) {
    return {
      original: data.original,
      changedPixels: data.changedPixels,
      totalPixels: data.totalPixels,
    };
  }
  if (id === "image/image-histogram" && Array.isArray(data.bins))
    return { bins: data.bins as [number, number, number][] };
}

export type Rectangle = Point & Pixels;
export interface CropControls {
  region: Rectangle;
  select: (region: Rectangle) => void;
}

export function dragBox(start: Point, end: Point): Rectangle {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(start.x - end.x) + 1,
    height: Math.abs(start.y - end.y) + 1,
  };
}

export function clipBox(rect: Rectangle, size: Pixels): Rectangle {
  const { x, y } = clampPoint(rect, size);
  return {
    x,
    y,
    width: Math.max(1, Math.min(size.width - x, rect.width)),
    height: Math.max(1, Math.min(size.height - y, rect.height)),
  };
}
