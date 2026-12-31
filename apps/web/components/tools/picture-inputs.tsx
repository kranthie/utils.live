"use client";
import { useLayoutEffect, useRef, useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { Crop, ImagePlus, Trash2, Upload } from "lucide-react";
import { PictureCanvas } from "@/components/renderers/picture-canvas";
import { Button } from "@/components/ui/button";
import {
  clampPoint,
  fileKind,
  localImage,
  type CropControls,
  type Pixels,
  type Point,
} from "@/lib/tools/image-workspace";
import type { Values } from "@/lib/tools/form-schema";
import { formatBytes } from "@/lib/utils";

type Resize = (size: Pixels, fit: "contain" | "cover") => void;

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  types: string[];
  limit: number;
  disabled: boolean;
  point?: Point;
  crop?: CropControls;
  onResize?: Resize;
  onPick?: (next: Point) => void;
  paired: boolean;
}

function PictureField({
  label,
  value,
  onChange,
  types,
  limit,
  disabled,
  point,
  onPick,
  onResize,
  crop,
  paired,
}: FieldProps): React.ReactElement {
  const t = useTranslations("tools.picture");
  const actions = useTranslations("editor.input");
  const region = useTranslations("tools.crop");
  const fileRef = useRef<HTMLInputElement>(null);
  const current = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<{
    name: string;
    size: number;
    src: string;
  }>();
  const [error, setError] = useState("");
  const [dimensions, setDimensions] = useState<Pixels>();
  const src = useMemo(() => localImage(value), [value]);
  const formatNames = [
    ...new Set(
      types
        .filter((v) => v.startsWith("image/"))
        .map((v) => v.slice(6).split("+")[0]!.toUpperCase())
    ),
  ].join(" · ");
  // Invalidate a slow file read after a clear, newer selection or replacement sample.
  useLayoutEffect(
    () => () => {
      current.current++;
    },
    []
  );
  function replace(file?: File): void {
    if (!file || disabled) return;
    const revision = ++current.current;
    setError("");
    setFile(undefined);
    setDimensions(undefined);
    onChange("");
    if (file.size > limit) {
      setError(t("limit", { size: formatBytes(limit) }));
      return;
    }
    const kind = fileKind(file, types);
    if (!kind || !file.size) {
      setError(t("invalid"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (current.current !== revision) return;
      if (typeof reader.result !== "string") {
        setError(actions("failedToRead"));
        return;
      }
      const next = reader.result;
      setFile({ name: file.name, size: file.size, src: next });
      onChange(next);
    };
    reader.onerror = () => {
      if (revision === current.current) setError(actions("failedToRead"));
    };
    reader.readAsDataURL(file.type ? file : file.slice(0, file.size, kind));
  }
  function clear(): void {
    current.current++;
    setFile(undefined);
    setError("");
    setDimensions(undefined);
    onChange("");
  }
  const target = point && dimensions ? clampPoint(point, dimensions) : point;
  const choose = (): void => fileRef.current?.click();
  return (
    <div
      className="picture-source"
      data-drag={dragging}
      role="group"
      aria-label={label}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(e) => {
        if (
          !(e.relatedTarget instanceof Node) ||
          !e.currentTarget.contains(e.relatedTarget)
        )
          setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        replace(e.dataTransfer.files[0]);
      }}
      onPaste={(e) => {
        const image = e.clipboardData.files[0];
        if (image) {
          e.preventDefault();
          replace(image);
        }
      }}
    >
      <input
        ref={fileRef}
        className="sr-only"
        type="file"
        tabIndex={-1}
        accept={types.join(",")}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => {
          replace(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {(paired || value) && (
        <div className="flex min-h-10 min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm font-medium">
            {file?.src === value ? file.name : label}
          </span>
          {value && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1"
                disabled={disabled}
                onClick={choose}
              >
                <Upload />
                {actions("uploadButton")}
              </Button>
              {paired && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={actions("clearAriaLabel") + " · " + label}
                  disabled={disabled}
                  onClick={clear}
                >
                  <Trash2 />
                </Button>
              )}
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="editor-error text-sm">
          {error}
        </p>
      )}
      {value ? (
        src ? (
          <PictureCanvas
            alt={label}
            src={src}
            point={point}
            crop={crop}
            onPick={onPick}
            onDimensions={setDimensions}
          />
        ) : (
          <p role="alert" className="text-muted-foreground m-auto">
            {t("invalid")}
          </p>
        )
      ) : (
        <button
          className="picture-drop"
          type="button"
          disabled={disabled}
          onClick={choose}
        >
          <ImagePlus aria-hidden />
          <span className="font-semibold">{t("choose")}</span>
          {!paired && <span>{t("drop")}</span>}
          {!paired && (
            <span className="text-xs">
              {formatNames}
              <br />
              {t("limit", { size: formatBytes(limit) })}
            </span>
          )}
        </button>
      )}
      {value && (
        <div className="text-muted-foreground flex flex-wrap justify-between gap-2 font-mono text-xs">
          {dimensions && (
            <span>
              {dimensions.width} × {dimensions.height} px
            </span>
          )}
          {file?.src === value && <span>{formatBytes(file.size)}</span>}
          {target && (
            <span>
              x {target.x} · y {target.y}
            </span>
          )}
        </div>
      )}
      {value && dimensions && onResize && (
        <div
          role="group"
          aria-label={t("scaleOriginal")}
          className="flex flex-wrap items-center gap-1"
        >
          {[25, 50, 100].map((percent) => {
            const width = Math.ceil((dimensions.width * percent) / 100);
            const height = Math.ceil((dimensions.height * percent) / 100);
            if (Math.max(width, height) > 8192) return null;
            return (
              <Button
                key={percent}
                variant="outline"
                size="sm"
                type="button"
                className="min-h-11 min-w-11 px-2 text-xs sm:min-h-9"
                title={t("scaleOriginal") + " · " + percent + "%"}
                onClick={() => onResize({ width, height }, "contain")}
              >
                {percent}%
              </Button>
            );
          })}
          <Button
            variant="outline"
            type="button"
            size="sm"
            className="min-h-11 gap-1 px-2 text-xs sm:min-h-9"
            aria-label={t("centerSquare")}
            title={t("centerSquare")}
            onClick={() => onResize({ width: 256, height: 256 }, "cover")}
          >
            <Crop aria-hidden="true" />
            256 × 256
          </Button>
        </div>
      )}
      {value && crop && dimensions && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="tool-field-help flex-[1_1_12rem]">
            {region("hint")}
          </span>
          <Button
            variant="outline"
            type="button"
            size="sm"
            onClick={() => crop.select({ x: 0, y: 0, ...dimensions })}
          >
            {region("full")}
          </Button>
        </div>
      )}
      {value && onPick && <p className="tool-field-help">{t("pick")}</p>}
    </div>
  );
}

interface PictureInputsProps {
  source: string;
  values: Values | null;
  onChange: (v: string) => void;
  types?: string[];
  limit?: number;
  disabled: boolean;
  point?: Point;
  crop?: CropControls;
  onResize?: Resize;
  onPick?: (point: Point) => void;
}

export function PictureInputs({
  source,
  values,
  onChange,
  types = [],
  limit = 10485760,
  disabled,
  point,
  onPick,
  onResize,
  crop,
}: PictureInputsProps): React.ReactElement {
  const t = useTranslations("tools.picture");
  // Two independent reads may finish on the same tick. Merge against the
  // latest pair so resolving one can't undo the other.
  const pair = useRef(values);
  useLayoutEffect(() => {
    pair.current = values;
  }, [values]);
  function update(key: "input1" | "input2", value: string): void {
    if (!pair.current) return;
    const next = { ...pair.current, [key]: value };
    pair.current = next;
    onChange(
      !next.input1 && !next.input2 && Object.keys(next).length <= 2
        ? ""
        : JSON.stringify(next, null, 2)
    );
  }
  const shared = { disabled, types, limit, paired: !!values };
  return (
    <div className="picture-sources" data-paired={!!values}>
      {values ? (
        <>
          <PictureField
            {...shared}
            label={t("original")}
            value={typeof values.input1 === "string" ? values.input1 : ""}
            onChange={(v) => update("input1", v)}
          />
          <PictureField
            {...shared}
            label={t("second")}
            value={typeof values.input2 === "string" ? values.input2 : ""}
            onChange={(v) => update("input2", v)}
          />
        </>
      ) : (
        <PictureField
          {...shared}
          label={t("original")}
          value={source}
          onChange={onChange}
          point={point}
          crop={crop}
          onPick={onPick}
          onResize={onResize}
        />
      )}
    </div>
  );
}
