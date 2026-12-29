import {
  canvasToDataUrl,
  createCanvas,
  getContext,
  loadImage,
} from "./canvas-utils";

type Effect =
  | "brightness"
  | "contrast"
  | "grayscale"
  | "sepia"
  | "invert"
  | "blur";

// WebKit can accept expando properties even when Canvas filters are unavailable.
// Test for the property before writing to it. Match the sRGB matrices in
// https://www.w3.org/TR/filter-effects-1/#FilterPrimitiveRepresentation
export function applyEffect(
  { data, width, height }: Pick<ImageData, "data" | "width" | "height">,
  effect: Effect,
  amount = 1
): void {
  if (effect === "blur") {
    blurLines(data, width, height, 4, width * 4, amount);
    blurLines(data, height, width, width * 4, 4, amount);
    return;
  }
  if (effect === "brightness" || effect === "contrast" || effect === "invert") {
    const slope = effect === "invert" ? -1 : amount;
    const offset =
      effect === "invert"
        ? 255
        : effect === "contrast"
          ? 127.5 * (1 - amount)
          : 0;
    const table = Uint8ClampedArray.from(
      { length: 256 },
      (_, n) => n * slope + offset
    );
    for (let i = 0; i < data.length; i += 4) {
      data[i] = table[data[i]!]!;
      data[i + 1] = table[data[i + 1]!]!;
      data[i + 2] = table[data[i + 2]!]!;
    }
    return;
  }
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!,
      g = data[i + 1]!,
      b = data[i + 2]!;
    if (effect === "grayscale") {
      data[i] =
        data[i + 1] =
        data[i + 2] =
          0.2126 * r + 0.7152 * g + 0.0722 * b;
    } else {
      data[i] = r + amount * (0.393 * r + 0.769 * g + 0.189 * b - r);
      data[i + 1] = g + amount * (0.349 * r + 0.686 * g + 0.168 * b - g);
      data[i + 2] = b + amount * (0.272 * r + 0.534 * g + 0.131 * b - b);
    }
  }
}

// The CSS blur uses a separable Gaussian. For σ >= 2, three sliding windows
// approximate it in linear time, even at radius 50. Pad with transparent
// pixels and work with premultiplied alpha to avoid fringes at cutouts.
// https://www.w3.org/TR/filter-effects-1/#feGaussianBlurElement
function blurLines(
  data: Uint8ClampedArray,
  length: number,
  lines: number,
  stride: number,
  lineStride: number,
  sigma: number
): void {
  const d = Math.round((sigma * 3 * Math.sqrt(2 * Math.PI)) / 4);
  const half = d >> 1;
  const pad = sigma < 2 ? Math.ceil(3 * sigma) : 3 * half;
  const size = length + 2 * pad;
  const a = new Float32Array(size * 4);
  const b = new Float32Array(size * 4);
  const kernel = Array.from({ length: 2 * pad + 1 }, (_, i) =>
    Math.exp(-0.5 * ((i - pad) / sigma) ** 2)
  );
  const norm = kernel.reduce((sum, x) => sum + x, 0);
  for (let line = 0; line < lines; line++) {
    a.fill(0);
    for (let n = 0, src = line * lineStride; n < length; n++, src += stride) {
      const out = (n + pad) * 4;
      const alpha = data[src + 3]!;
      a[out] = data[src]! * alpha;
      a[out + 1] = data[src + 1]! * alpha;
      a[out + 2] = data[src + 2]! * alpha;
      a[out + 3] = alpha;
    }
    if (sigma < 2) {
      for (let i = 4 * pad; i < 4 * (pad + length); i++) {
        let sum = 0;
        for (let k = 0; k < kernel.length; k++)
          sum += kernel[k]! * a[i + 4 * (k - pad)]!;
        b[i] = sum / norm;
      }
    } else {
      const other = d - half - 1;
      box(a, b, half, other);
      box(b, a, other, half);
      box(a, b, half, half);
    }
    for (let n = 0, dest = line * lineStride; n < length; n++, dest += stride) {
      const i = (n + pad) * 4;
      const alpha = b[i + 3]!;
      const scale = alpha >= 0.5 ? 1 / alpha : 0;
      data[dest] = b[i]! * scale;
      data[dest + 1] = b[i + 1]! * scale;
      data[dest + 2] = b[i + 2]! * scale;
      data[dest + 3] = alpha;
    }
  }
}

function box(
  input: Float32Array,
  output: Float32Array,
  left: number,
  right: number
): void {
  const count = left + right + 1;
  for (let channel = 0; channel < 4; channel++) {
    let sum = 0;
    for (let i = channel; i < right * 4; i += 4) sum += input[i]!;
    for (let i = channel; i < input.length; i += 4) {
      if (i + right * 4 < input.length) sum += input[i + right * 4]!;
      output[i] = sum / count;
      if (i >= left * 4) sum -= input[i - left * 4]!;
    }
  }
}

export async function renderEffect(
  url: string,
  effect: Effect,
  amount = 1
): Promise<string> {
  const { image, width, height } = await loadImage(url);
  try {
    const canvas = createCanvas(width, height);
    const ctx = getContext(canvas);
    if ("filter" in ctx) {
      ctx.filter =
        effect + "(" + amount + (effect === "blur" ? "px" : "") + ")";
    }
    ctx.drawImage(image, 0, 0);
    if (!ctx.filter || ctx.filter === "none") {
      const pixels = ctx.getImageData(0, 0, width, height);
      applyEffect(pixels, effect, amount);
      ctx.putImageData(pixels, 0, 0);
    }
    return canvasToDataUrl(canvas, "image/png");
  } finally {
    if ("close" in image) image.close();
  }
}
