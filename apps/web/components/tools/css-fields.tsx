"use client";

import { useMemo, useState, type ReactElement } from "react";
import { useTranslations } from "next-intl";
import { Link2, Plus, X } from "lucide-react";
import {
  defaultDirection,
  gradientStops,
  type ColorStop,
} from "@utils-live/tools/css-values";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
import {
  fieldName,
  type SchemaField,
  type Values,
} from "@/lib/tools/form-schema";
import type { Design } from "@/lib/tools/css-example";
import { SchemaFieldRenderer } from "./schema-field-renderer";
import "@/styles/css-demo.css";

const presets = [
  "#0f766e, #2dd4bf, #fef3c7",
  "#312e81, #6366f1, #e879f9",
  "#fb7185, #fdba74, #fef9c3",
  "#172554, #0284c7, #a5f3fc",
];
const corners = ["topLeft", "topRight", "bottomRight", "bottomLeft"];
const angles: Record<string, number> = {
  "to top": 0,
  "to right": 90,
  "to bottom": 180,
  "to left": 270,
  "to top right": 45,
  "to bottom right": 135,
  "to bottom left": 225,
  "to top left": 315,
};

function parseStops(text: string): ColorStop[] {
  if (text.length > 4096) return [];
  try {
    return gradientStops(text);
  } catch {
    return [];
  }
}

// Resolve CSS functions and named colors with the browser. A transparent
// stop should keep its opacity when the user changes the hue.
function swatch(color: string): { hex: string; alpha: string } | null {
  if (
    typeof document === "undefined" ||
    !CSS.supports("color", color) ||
    /var\(|currentcolor|inherit|transparent/i.test(color)
  )
    return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const hex = Array.from(context.getImageData(0, 0, 1, 1).data, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
  return {
    hex: "#" + hex.slice(0, 6),
    alpha: hex.endsWith("ff") ? "" : hex.slice(6),
  };
}

function Picker({
  color,
  index,
  disabled,
  change,
}: {
  color: string;
  index: number;
  disabled: boolean;
  change: (next: string) => void;
}): ReactElement {
  const t = useTranslations("tools.cssDemo");
  const parsed = useMemo(
    () => (disabled ? null : swatch(color)),
    [color, disabled]
  );
  const label = t("color", { number: index + 1 });
  return (
    <input
      type="color"
      aria-label={label}
      title={label}
      className="tool-swatch"
      disabled={disabled}
      value={parsed?.hex ?? "#000000"}
      onChange={(event) => change(event.target.value + (parsed?.alpha ?? ""))}
    />
  );
}

function Stops({
  text,
  disabled,
  set,
}: {
  text: string;
  disabled: boolean;
  set: (text: string) => void;
}): ReactElement {
  const t = useTranslations("tools.cssDemo");
  const stops = parseStops(text);
  const update = (list: ColorStop[]): void =>
    set(
      list
        .map((stop) => [stop.color, stop.position].filter(Boolean).join(" "))
        .join(", ")
    );
  return (
    <div className="css-stops">
      <div className="css-presets">
        {presets.map((colors) => (
          <button
            key={colors}
            type="button"
            aria-label={t("apply") + " " + colors}
            aria-pressed={colors === text}
            title={colors}
            disabled={disabled}
            onClick={() => set(colors)}
          >
            <span
              style={{
                backgroundImage: "linear-gradient(110deg, " + colors + ")",
              }}
            />
          </button>
        ))}
      </div>
      {stops.length > 0 && stops.length <= 16 && (
        <ul>
          {stops.map(({ color, position }, index) => (
            <li key={index}>
              <Picker
                color={color}
                index={index}
                disabled={disabled}
                change={(next) =>
                  update(
                    stops.map((item, i) =>
                      index === i ? { ...item, color: next } : item
                    )
                  )
                }
              />
              <span className="sr-only">
                {t("stop", { number: index + 1 })}
              </span>
              <code>{color}</code>
              <code>{position}</code>
              {stops.length > 2 && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={t("remove", { number: index + 1 })}
                  disabled={disabled}
                  onClick={() =>
                    update(stops.filter((_item, i) => index !== i))
                  }
                >
                  <X aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {stops.length > 0 && stops.length < 16 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => update([...stops, { color: "#2dd4bf", position: "" }])}
        >
          <Plus aria-hidden />
          {t("add")}
        </Button>
      )}
    </div>
  );
}

export function CssFields({
  toolId,
  schema,
  values,
  onChange,
}: {
  toolId: Design;
  schema: SchemaField;
  values: Values;
  onChange: (values: Values) => void;
}): ReactElement {
  const t = useTranslations("tools.cssDemo");
  const [linked, setLinked] = useState(false);
  const disabled = !useHydrated();
  const properties = schema.properties ?? {};
  const value = (key: string): unknown => {
    if (
      key === "direction" &&
      toolId === "css/gradient-generator" &&
      values.direction === undefined
    ) {
      return defaultDirection(
        typeof values.type === "string" ? values.type : "linear"
      );
    }
    return values[key] === undefined ? properties[key]?.default : values[key];
  };
  const link = linked && new Set(corners.map(value)).size === 1;
  const set = (key: string, next: unknown): void => {
    const patch: Values = { [key]: next };
    if (
      toolId === "css/gradient-generator" &&
      key === "type" &&
      typeof next === "string"
    )
      patch.direction = defaultDirection(next);
    if (link && corners.includes(key))
      for (const corner of corners) patch[corner] = next;
    onChange({ ...values, ...patch });
  };
  function field(key: string, unit?: string): ReactElement {
    const prop = properties[key]!;
    const keepHint = key === "colors" || key.startsWith("custom");
    const title = fieldName(key, prop) + (unit ? " (" + unit + ")" : "");
    const control = (
      <SchemaFieldRenderer
        key={key}
        fieldKey={key}
        idPrefix="gen-"
        field={{
          ...prop,
          title,
          description: keepHint ? prop.description : undefined,
        }}
        value={value(key)}
        disabled={disabled}
        isRequired={true}
        onChange={set}
      />
    );
    if (toolId !== "css/box-shadow" || prop.type !== "number") return control;
    const number = value(key);
    const current = typeof number === "number" ? number : 0;
    return (
      <div className="css-shadow-control">
        {control}
        <input
          type="range"
          aria-label={title}
          disabled={disabled}
          min={prop.minimum ?? Math.min(-48, current)}
          max={Math.max(48, current)}
          value={current}
          onChange={(event) => set(key, event.target.valueAsNumber)}
        />
      </div>
    );
  }
  const pair = (first: string, second: string, unit?: string): ReactElement => (
    <div className="css-field-pair">
      {field(first, unit)}
      {field(second, unit)}
    </div>
  );

  if (toolId === "css/gradient-generator") {
    const direction = String(value("direction"));
    const kind = value("type");
    const angle =
      angles[direction] ??
      Number(direction.match(/^(?:from\s+)?(-?[\d.]+)deg/i)?.[1] ?? 0);
    return (
      <div className="css-fields">
        {pair("type", "direction")}
        {kind !== "radial" && (
          <label className="css-angle tool-field-label">
            {t("angle")}
            <input
              type="range"
              min={0}
              max={360}
              aria-label={t("angle")}
              value={
                angle === 360
                  ? 360
                  : Number.isFinite(angle)
                    ? ((angle % 360) + 360) % 360
                    : 0
              }
              disabled={disabled}
              onChange={(event) =>
                set(
                  "direction",
                  (kind === "conic" ? "from " : "") +
                    event.target.value +
                    "deg" +
                    (kind === "conic"
                      ? (direction.match(/\s+at\s+.+$/i)?.[0] ?? "")
                      : "")
                )
              }
            />
            <span className="font-mono">
              {Number.isFinite(angle) ? angle : 0}°
            </span>
          </label>
        )}
        {field("colors")}
        <Stops
          text={String(value("colors"))}
          disabled={disabled}
          set={(text) => set("colors", text)}
        />
        {field("repeating")}
      </div>
    );
  }
  if (toolId === "css/grid-generator") {
    return (
      <div className="css-fields">
        {pair("columns", "rows")}
        {pair("columnGap", "rowGap", "px")}
        {pair("columnSizing", "rowSizing")}
        {value("columnSizing") === "custom" && field("customColumns")}
        {value("rowSizing") === "custom" && field("customRows")}
        {pair("alignItems", "justifyItems")}
      </div>
    );
  }
  if (toolId === "css/flexbox-generator")
    return (
      <div className="css-fields">
        {pair("direction", "flexWrap")}
        {pair("justifyContent", "alignItems")}
        {field("gap", "px")}
        {field("itemCount")}
      </div>
    );

  if (toolId === "css/border-radius")
    return (
      <div className="css-fields">
        <div className="css-field-pair items-end">
          {field("unit")}
          <Button
            variant="outline"
            type="button"
            disabled={disabled}
            aria-pressed={link}
            onClick={() => {
              setLinked(!link);
              if (!link)
                onChange({
                  ...values,
                  ...Object.fromEntries(
                    corners.map((key) => [key, value("topLeft")])
                  ),
                });
            }}
          >
            <Link2 aria-hidden />
            {t("link")}
          </Button>
        </div>
        {pair("topLeft", "topRight")}
        {pair("bottomLeft", "bottomRight")}
      </div>
    );
  return (
    <div className="css-fields">
      {pair("offsetX", "offsetY", "px")}
      {pair("blur", "spread", "px")}
      <div className="css-shadow-color">
        <Picker
          color={String(value("color"))}
          index={0}
          disabled={disabled}
          change={(text) => set("color", text)}
        />
        <label className="tool-field-label">
          {fieldName("color", properties.color!)}
          <Input
            id="gen-color"
            type="text"
            disabled={disabled}
            className="tool-field-input font-mono"
            value={String(value("color"))}
            onChange={(event) => set("color", event.target.value)}
          />
        </label>
      </div>
      {field("inset")}
    </div>
  );
}
