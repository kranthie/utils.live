"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { ToolExample } from "@utils-live/tools";
import { CodeSnippet } from "@/components/shared/code-snippet";

const Histogram = dynamic(() =>
  import("@/components/renderers/picture-report").then((mod) => mod.Histogram)
);

export function ExampleHistogram({
  bins,
  report,
}: {
  bins: NonNullable<ToolExample["rgbHistogram"]>;
  report: string;
}): React.ReactElement {
  const shell = useTranslations("tools.shell");
  return (
    <>
      <div className="grid flex-1 content-center p-4">
        <Histogram bins={bins} />
      </div>
      <details className="border-t">
        <summary className="text-muted-foreground hover:text-primary min-h-11 cursor-pointer px-3 py-3 text-sm font-medium">
          {shell("sourceLabel")} · TXT
        </summary>
        <pre
          tabIndex={0}
          aria-label={shell("sourceLabel")}
          className="max-h-64"
        >
          <code>{report}</code>
        </pre>
      </details>
    </>
  );
}

export function exampleImage(src: unknown): src is string {
  return (
    typeof src === "string" &&
    src.length <= 12000 &&
    /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src)
  );
}

function SampleImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}): React.ReactElement {
  const [size, setSize] = useState<{ width: number; height: number }>();
  const aspect = size ? size.width / size.height : 1.5;
  return (
    <figure className="grid min-w-0 content-center gap-1.5">
      <div className="grid h-32 place-items-center">
        <span
          className="picture-checker outline-border relative w-full overflow-hidden rounded-sm outline"
          style={{ aspectRatio: aspect, maxWidth: aspect * 8 + "rem" }}
        >
          <Image
            fill
            unoptimized
            alt={alt}
            src={src}
            className="object-contain"
            onLoad={({ currentTarget: img }) =>
              setSize({ width: img.naturalWidth, height: img.naturalHeight })
            }
          />
        </span>
      </div>
      <figcaption className="text-muted-foreground flex min-h-4 flex-wrap items-center justify-center gap-x-2 font-mono text-xs tabular-nums">
        {src.slice(11, src.indexOf(";")).toUpperCase()}{" "}
        <span>{size && size.width + " × " + size.height + " px"}</span>
      </figcaption>
    </figure>
  );
}

export function ExampleRaster({
  value,
  images,
  alt,
}: {
  value: string;
  images: string[];
  alt: string;
}): React.ReactElement {
  const shell = useTranslations("tools.shell");
  return (
    <>
      <div
        className={
          "grid flex-1 content-center gap-2 p-3" +
          (images.length > 1 ? " grid-cols-2" : "")
        }
      >
        {images.map((src, i) => (
          <SampleImage
            key={i + src}
            src={src}
            alt={images.length > 1 ? alt + " " + (i + 1) : alt}
          />
        ))}
      </div>
      <details className="border-t">
        <summary className="text-muted-foreground hover:text-primary min-h-11 cursor-pointer px-3 py-3 text-sm font-medium">
          {shell("sourceLabel")} · Base64
        </summary>
        <pre tabIndex={0} aria-label={alt} className="max-h-52">
          <code>{value}</code>
        </pre>
      </details>
    </>
  );
}

// Only run the small published examples. Never use editor contents or read
// saved tool preferences. Keep a meaningful static caption without JavaScript.
async function renderSample(
  id: string,
  sample: ToolExample
): Promise<string | null> {
  const input =
    typeof sample.input === "string" ? { input: sample.input } : sample.input;
  const raster =
    id.startsWith("image/") && Object.values(input).every(exampleImage);
  const vector =
    (id === "svg/svg-to-png" || id === "svg/svg-to-jpg") &&
    typeof input.input === "string" &&
    input.input.length < 12000;
  if (!raster && !vector) return null;
  const { executeTool, loadToolById } =
    await import("@utils-live/tools/runtime");
  const tool = await loadToolById(id);
  if (!tool) return null;
  const result = await executeTool(tool, input, sample.options);
  if (!result.success || !result.data || typeof result.data !== "object")
    return null;
  const data = result.data as Record<string, unknown>;
  const value = id === "image/image-diff" ? data.modified : data.output;
  if (typeof value !== "string") return null;
  const images = value.split("\n");
  return images.length <= 4 && images.every(exampleImage) ? value : null;
}

export function ExampleImageResult({
  id,
  example,
}: {
  id: string;
  example: ToolExample;
}): React.ReactElement {
  const t = useTranslations("tools.documentation");
  const panel = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<{
    id: string;
    example: ToolExample;
    value: string | null;
  }>();
  useEffect(() => {
    let active = true;
    const element = panel.current;
    if (!element) return;
    function start(): void {
      void renderSample(id, example)
        .catch(() => null)
        .then((value) => {
          if (active) setResult({ id, example, value });
        });
    }
    if (typeof IntersectionObserver === "undefined") {
      start();
      return () => {
        active = false;
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { rootMargin: "160px" }
    );
    observer.observe(element);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [id, example]);
  const value =
    result?.id === id && result.example === example ? result.value : undefined;
  return (
    <div ref={panel} className="grid min-w-0">
      <CodeSnippet
        value={value ?? ""}
        copyable={Boolean(value)}
        label={t("output")}
      >
        {value ? (
          <ExampleRaster
            value={value}
            images={value.split("\n")}
            alt={t("output") + " · " + example.title}
          />
        ) : (
          <div className="text-muted-foreground grid min-h-52 content-center gap-3 p-4 text-sm leading-6">
            <p>{example.output}</p>
            {value === null && <p role="status">{t("previewUnavailable")}</p>}
          </div>
        )}
      </CodeSnippet>
    </div>
  );
}
