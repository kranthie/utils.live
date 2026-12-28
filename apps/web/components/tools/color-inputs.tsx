"use client";

import { ArrowDownUp, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import {
  type RGB,
  CSS_COLORS,
  parseHex,
  rgbToHex,
} from "@utils-live/tools/color-utils";
import { colorModel, readColor, writeColor } from "@/lib/tools/color-workspace";
import type { Values } from "@/lib/tools/form-schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "@/styles/colors.css";

const presets = [
  "#000000",
  "#FFFFFF",
  "#F04C68",
  "#F59E0B",
  "#0D9488",
  "#2563EB",
  "#8B5CF6",
];
const names = [
  "midnightblue",
  "white",
  "crimson",
  "gold",
  "seagreen",
  "dodgerblue",
  "blueviolet",
];
const channels = [
  ["r", "red"],
  ["g", "green"],
  ["b", "blue"],
] as const;

function ColorField({
  toolId,
  label,
  value,
  disabled,
  onChange,
  paired = false,
}: {
  toolId: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
  paired?: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.palette");
  const id = useId();
  const model = colorModel(toolId);
  const named = model === "name";
  const rgb = readColor(toolId, value);
  const selected = rgb && rgbToHex(rgb);
  const base = rgb ?? { r: 0, g: 0, b: 0 };
  const submit = (next: RGB): void => onChange(writeColor(toolId, next));
  const placeholder = named
    ? "coral"
    : writeColor(toolId, { r: 13, g: 148, b: 136 });
  return (
    <div className="color-field">
      <label className="tool-field-label" htmlFor={id}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        {named ? (
          <span
            className="size-11 shrink-0 rounded-lg border"
            aria-hidden
            style={{ backgroundColor: selected }}
          />
        ) : (
          <input
            type="color"
            className="tool-swatch"
            data-empty={!selected}
            value={selected ?? "#000000"}
            disabled={disabled}
            aria-label={t("pick", { name: label })}
            onChange={(event) => submit(parseHex(event.target.value))}
          />
        )}
        <Input
          className="tool-field-input font-mono"
          id={id}
          placeholder={placeholder}
          autoCorrect="off"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          dir="ltr"
          value={value}
          disabled={disabled}
          aria-invalid={!!value && !selected}
          aria-describedby={
            model === "color" && !paired ? id + "-hint" : undefined
          }
          onChange={(event) => onChange(event.target.value)}
          list={named ? id + "-names" : undefined}
        />
        {named && (
          <datalist id={id + "-names"}>
            {Object.keys(CSS_COLORS).map((name) => (
              <option value={name} key={name} />
            ))}
          </datalist>
        )}
      </div>
      {model === "color" && !paired && (
        <p id={id + "-hint"} className="tool-field-help font-mono">
          #RRGGBB · rgb() · hsl() · {t("name")}
        </p>
      )}
      <div
        className="color-presets"
        role="group"
        aria-label={label + " · " + t("presets")}
      >
        {(named ? names : presets).map((v) => {
          const hex = named ? CSS_COLORS[v]! : v;
          const active = selected === hex;
          const text = named ? v : writeColor(toolId, parseHex(hex));
          return (
            <button
              key={v}
              type="button"
              disabled={disabled}
              title={text}
              aria-label={text}
              aria-pressed={active}
              onClick={() => onChange(text)}
            >
              <span style={{ backgroundColor: hex }}>
                {active && (
                  <Check
                    className="size-4 rounded-full bg-black/75 p-0.5 text-white"
                    aria-hidden
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
      {!named && !paired && (
        <div className="color-channels">
          {channels.map(([key, channel]) => (
            <label key={key}>
              <span>{t(channel)}</span>
              <input
                type="range"
                min="0"
                max="255"
                step="1"
                disabled={disabled}
                aria-label={t(channel)}
                value={base[key]}
                onChange={(event) =>
                  submit({ ...base, [key]: event.target.valueAsNumber })
                }
                style={{
                  backgroundImage:
                    "linear-gradient(90deg," +
                    rgbToHex({ ...base, [key]: 0 }) +
                    "," +
                    rgbToHex({ ...base, [key]: 255 }) +
                    ")",
                }}
              />
              <span aria-hidden>{rgb?.[key] ?? "–"}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function ColorInputs({
  toolId,
  source,
  values,
  disabled,
  onChange,
}: {
  toolId: string;
  source: string;
  values: Values | null;
  disabled: boolean;
  onChange: (next: string) => void;
}): React.ReactElement {
  const t = useTranslations("tools.palette");
  if (!values) {
    const model = colorModel(toolId);
    return (
      <ColorField
        toolId={toolId}
        disabled={disabled}
        value={source}
        label={model === "color" || model === "name" ? t(model) : model}
        onChange={onChange}
      />
    );
  }
  const contrast = toolId === "color/contrast-checker";
  const a = typeof values.input1 === "string" ? values.input1 : "";
  const b = typeof values.input2 === "string" ? values.input2 : "";
  function update(first: string, second: string): void {
    const next = { ...values, input1: first, input2: second };
    onChange(
      !first && !second && Object.keys(next).length === 2
        ? ""
        : JSON.stringify(next, null, 2)
    );
  }
  return (
    <div className="color-pair">
      <ColorField
        paired
        toolId={toolId}
        label={t(contrast ? "foreground" : "first")}
        value={a}
        onChange={(v) => update(v, b)}
        disabled={disabled}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="mx-auto my-2 flex gap-1.5"
        onClick={() => update(b, a)}
        disabled={disabled || a === b}
      >
        <ArrowDownUp aria-hidden />
        {t("swap")}
      </Button>
      <ColorField
        paired
        toolId={toolId}
        label={t(contrast ? "background" : "second")}
        value={b}
        onChange={(v) => update(a, v)}
        disabled={disabled}
      />
    </div>
  );
}
