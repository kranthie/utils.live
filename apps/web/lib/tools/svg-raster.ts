export interface RasterSize {
  scale: number;
  width: number;
  height: number;
}

// Get the asset dimensions from the generated SVG, independent of how far
// the preview has been scaled down to fit a phone.
export function rasterSizes(source: string): RasterSize[] {
  const head = source.match(/^\s*<svg\b[^>]*>/i)?.[0];
  if (!head) return [];
  const box = head
    .match(/\sviewBox=["']([^"']+)["']/i)?.[1]
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const width = Number(
    head.match(/\swidth=["']([\d.]+)(?:px)?["']/i)?.[1] ?? box?.[2]
  );
  const height = Number(
    head.match(/\sheight=["']([\d.]+)(?:px)?["']/i)?.[1] ?? box?.[3]
  );
  if (!(width > 0 && height > 0)) return [];
  // Limit the raster work surface to 64 MiB of RGBA pixels. The vector
  // original remains available even for very long barcodes or large charts.
  return [1, 2, 3, 4]
    .map((scale) => ({
      scale,
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    }))
    .filter(
      (size) =>
        size.width > 0 &&
        size.height > 0 &&
        size.width <= 8192 &&
        size.height <= 8192 &&
        size.width * size.height <= 16 * 1024 * 1024
    );
}

export async function rasterize(
  source: string,
  size: RasterSize
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  const url = URL.createObjectURL(
    new Blob([source], { type: "image/svg+xml;charset=utf-8" })
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function asPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG unavailable"))),
      "image/png"
    )
  );
}

export async function scan(
  canvas: HTMLCanvasElement,
  signal: AbortSignal
): Promise<boolean> {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  const { width, height } = canvas;
  // Test the raster on white paper, including any transparency.
  context.fillStyle = "white";
  context.globalCompositeOperation = "destination-over";
  context.fillRect(0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);
  return new Promise<boolean>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./scan-qr.worker.ts", import.meta.url));
    function stop(): void {
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      worker.terminate();
    }
    function fail(): void {
      stop();
      reject(new Error("Scan unavailable"));
    }
    const timer = setTimeout(fail, 20000);
    signal.addEventListener("abort", fail, { once: true });
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }: MessageEvent<boolean>) => {
      stop();
      resolve(data);
    };
    try {
      worker.postMessage(pixels, [pixels.data.buffer]);
    } catch {
      fail();
    }
  });
}
