import { useId } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import type { SchemaField } from "./schema-field-renderer";

interface FormatSettings {
  minimum: number;
  maximum: number;
  indent: number;
  description?: string | undefined;
  sortKeys?: boolean | undefined;
}

// Inline only a complete, bounded set of formatting controls. Any extra
// fields keep the whole schema in the regular options panel.
export function getFormatSettings(
  fields: Record<string, SchemaField>
): FormatSettings | null {
  const { indent, sortKeys } = fields;
  if (
    !indent ||
    (indent.type !== "integer" && indent.type !== "number") ||
    typeof indent.default !== "number" ||
    indent.minimum === undefined ||
    indent.maximum === undefined ||
    indent.minimum < 0 ||
    indent.maximum > 8 ||
    Object.keys(fields).some((key) => key !== "indent" && key !== "sortKeys") ||
    (sortKeys &&
      (sortKeys.type !== "boolean" || typeof sortKeys.default !== "boolean"))
  )
    return null;
  return {
    indent: indent.default,
    minimum: indent.minimum,
    maximum: indent.maximum,
    description: indent.description,
    sortKeys: sortKeys ? Boolean(sortKeys.default) : undefined,
  };
}

export function FormatControls({
  settings,
  jsonOnlySort,
  options,
  onChange,
  modified,
  onReset,
}: {
  settings: FormatSettings;
  jsonOnlySort: boolean;
  options: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  modified: boolean;
  onReset: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.shell");
  const ready = useHydrated();
  const hint = useId();
  const selected = Number(options.indent ?? settings.indent);
  const label = (count: number): string =>
    count === 0 ? t("minify") : t("spaces", { count });
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1 min-[375px]:gap-2 sm:gap-4">
      <div className="bg-card hover:border-brand/50 focus-within:ring-ring relative flex h-11 min-w-[5.625rem] items-center justify-between gap-1 rounded-xl border px-1.5 text-[13px] font-medium focus-within:ring-2 min-[375px]:px-2 md:h-10 md:px-3">
        <span aria-hidden="true">{label(selected)}</span>
        <select
          aria-label={t("indent")}
          aria-describedby={settings.description ? hint : undefined}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          value={selected}
          disabled={!ready}
          onChange={(event) =>
            onChange({ ...options, indent: Number(event.target.value) })
          }
        >
          {Array.from(
            { length: settings.maximum - settings.minimum + 1 },
            (_, i) => {
              const count = settings.minimum + i;
              return (
                <option key={count} value={count}>
                  {label(count)}
                </option>
              );
            }
          )}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none size-4"
        />
        {settings.description && (
          <span className="sr-only" id={hint}>
            {settings.description}
          </span>
        )}
      </div>
      {settings.sortKeys !== undefined && (
        <label className="flex min-h-11 cursor-pointer items-center gap-1.5 text-[13px] font-medium md:min-h-10">
          <input
            type="checkbox"
            disabled={!ready}
            className="accent-primary size-4.5 cursor-pointer"
            checked={Boolean(options.sortKeys ?? settings.sortKeys)}
            onChange={(event) =>
              onChange({ ...options, sortKeys: event.target.checked })
            }
          />
          {t(jsonOnlySort ? "sortJsonKeys" : "sortKeys")}
        </label>
      )}
      <button
        type="button"
        className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-11 items-center justify-center rounded-lg disabled:pointer-events-none md:size-9"
        disabled={!modified}
        onClick={onReset}
        title={t("resetAriaLabel")}
        aria-label={t("resetAriaLabel")}
      >
        <RotateCcw className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
