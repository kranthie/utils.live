import { useId } from "react";
import { RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  fieldName,
  type SchemaField,
  type Values,
} from "@/lib/tools/form-schema";

type Option = [string, SchemaField];

// Leave multi-field and free-form settings together in the full options form.
export function compactOption(fields: Option[]): Option | undefined {
  const only = fields.length === 1 ? fields[0] : undefined;
  if (!only) return;
  const field = only[1];
  if (field.default === undefined) return;
  if (field.type === "boolean" || field.enum?.length) return only;
}

export function CompactOption({
  option,
  values,
  onChange,
  modified,
  onReset,
  disabled,
}: {
  option: Option;
  values: Values;
  onChange: (values: Values) => void;
  modified: boolean;
  onReset: () => void;
  disabled: boolean;
}): React.ReactElement {
  const id = useId();
  const t = useTranslations("tools.shell");
  const toolLabels = useTranslations("tools");
  const [key, field] = option;
  const label = fieldName(key, field);
  const selected = values[key] ?? field.default;
  const update = (value: unknown): void =>
    onChange({ ...values, [key]: value });
  const choices = field.enum ?? [];
  const hint = field.description;
  function choiceName(item: unknown, i: number): string {
    if (key === "inputUnit" && item === "auto") return t("detectUnit");
    if (key === "dateOrder") {
      if (item === "month-first") return toolLabels("calendar.monthFirst");
      if (item === "day-first") return toolLabels("calendar.dayFirst");
      if (item === "flag") return toolLabels("calendar.flag");
    }
    return field.enumNames?.[i] ?? String(item);
  }
  return (
    <div className="compact-option" title={hint}>
      {field.type === "boolean" ? (
        <div className="flex min-h-11 min-w-0 items-center gap-2">
          <Switch
            id={id}
            checked={Boolean(selected)}
            onCheckedChange={update}
            disabled={disabled}
            aria-describedby={hint ? id + "-hint" : undefined}
          />
          <label
            htmlFor={id}
            className="cursor-pointer text-[13px] leading-snug font-medium wrap-anywhere"
          >
            {label}
          </label>
          {hint && (
            <span id={id + "-hint"} className="sr-only">
              {hint}
            </span>
          )}
        </div>
      ) : (
        <SearchableSelect
          name={id}
          label={label}
          description={hint}
          options={choices.map((item, i) => ({
            value: item,
            label: choiceName(item, i),
          }))}
          searchable={choices.length > 5}
          value={selected}
          disabled={disabled}
          onChange={update}
          className="compact-choice"
        />
      )}
      {modified && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground size-11 shrink-0 md:size-9"
          onClick={onReset}
          disabled={disabled}
          aria-label={t("resetAriaLabel")}
          title={t("resetAriaLabel")}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
