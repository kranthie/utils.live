"use client";

import { useState } from "react";
import { supportedZones } from "@/lib/tools/time-workspace";
import { useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import dynamic from "next/dynamic";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { cn } from "@/lib/utils";
import {
  fieldName,
  numericStep,
  prepareFields,
  resolveField,
  type SchemaField,
  type Values,
} from "@/lib/tools/form-schema";
import "@/styles/fields.css";

export type { SchemaField };

const CollectionField = dynamic(() =>
  import("./collection-field").then((m) => m.CollectionField)
);

export interface FieldContext {
  idPrefix?: string;
  disabled?: boolean;
  definitions?: SchemaField["$defs"];
  depth?: number;
}

export function FieldList({
  schema,
  values,
  onChange,
  ...context
}: FieldContext & {
  schema: SchemaField;
  values: Values;
  onChange: (values: Values) => void;
}): React.ReactElement {
  const fields = Object.entries(schema.properties ?? {});
  const render = ([key, field]: [string, SchemaField]): React.ReactElement => (
    <SchemaFieldRenderer
      key={key}
      fieldKey={key}
      field={field}
      value={values[key] === undefined ? field.default : values[key]}
      isRequired={schema.required?.includes(key) === true && key !== "replace"}
      onChange={(name, value) =>
        onChange(prepareFields(schema, { ...values, [name]: value }))
      }
      {...context}
      definitions={context.definitions ?? schema.$defs}
    />
  );
  const controls = [];
  for (let index = 0; index < fields.length; index++) {
    const entry = fields[index]!;
    const next = fields[index + 1];
    if (next && pairs.has(entry[0] + ":" + next[0])) {
      controls.push(
        <div key={entry[0] + "-pair"} className="tool-field-pair">
          {render(entry)}
          {render(next)}
        </div>
      );
      index++;
    } else controls.push(render(entry));
  }
  return <div className="tool-fields">{controls}</div>;
}

const pairs = new Set([
  "find:replace",
  "firstName:lastName",
  "labels:data",
  "xAxis:yAxis",
  "xLabel:yLabel",
  "width:height",
  "darkColor:lightColor",
  "foreground:background",
  "size:logoSize",
  "table:tableAlias",
  "limit:offset",
  "phone:email",
  "startDate:endDate",
  "minLength:maxLength",
  "from:to",
  "x:y",
  "key:value",
]);

export interface SchemaFieldRendererProps extends FieldContext {
  fieldKey: string;
  field: SchemaField;
  isRequired: boolean;
  value: unknown;
  onChange: (key: string, value: unknown) => void;
}

function RevealButton({
  label,
  visible,
  onClick,
  disabled,
}: {
  label: string;
  visible: boolean;
  onClick: () => void;
  disabled: boolean;
}): React.ReactElement {
  const t = useTranslations("tools.fields");
  return (
    <button
      type="button"
      aria-label={t(visible ? "hide" : "show", { name: label })}
      className="text-muted-foreground hover:bg-muted grid size-11 shrink-0 cursor-pointer place-content-center rounded-md"
      disabled={disabled}
      onClick={onClick}
    >
      {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  );
}

export function SchemaFieldRenderer(
  props: SchemaFieldRendererProps
): React.ReactElement {
  const {
    fieldKey,
    value,
    definitions,
    disabled = false,
    idPrefix = "",
    onChange,
  } = props;
  const field = resolveField(props.field, definitions);
  const label = fieldName(fieldKey, field);
  const id = idPrefix + fieldKey;
  const [visible, setVisible] = useState(false);
  const [zones, setZones] = useState<string[]>();
  const required = props.isRequired && field.default === undefined;
  const description =
    field.description?.toLowerCase() === label.toLowerCase()
      ? undefined
      : field.description;
  const descId = description ? id + "-desc" : undefined;
  const title = (
    <label id={id + "-label"} htmlFor={id} className="tool-field-label">
      {label}
      {required && (
        <span className="text-destructive ml-1" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
  const hint = description && (
    <p id={descId} className="tool-field-help">
      {description}
    </p>
  );
  const update = (next: unknown): void => onChange(fieldKey, next);
  if (field.type === "boolean")
    return (
      <div className="flex min-h-11 items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5 wrap-anywhere">
          {title}
          {hint}
        </div>
        <Switch
          id={id}
          aria-describedby={descId}
          checked={Boolean(value)}
          disabled={disabled}
          onCheckedChange={update}
        />
      </div>
    );

  if (field.enum?.length)
    return (
      <SearchableSelect
        name={id}
        label={label}
        description={description}
        required={required}
        disabled={disabled}
        options={field.enum.map((item, index) => ({
          value: item,
          label: field.enumNames?.[index] ?? String(item),
        }))}
        value={value ?? null}
        onChange={update}
        searchable={field.enum.length > 5}
      />
    );

  const common = {
    name: id,
    id,
    disabled,
    required,
    "aria-describedby": descId,
    autoComplete: "off",
    autoCapitalize: "off",
    spellCheck: false,
  };
  if (field.type === "number" || field.type === "integer") {
    const sliderId = idPrefix + "slider-" + fieldKey;
    const { minimum: min, maximum: max } = field;
    const bounded = min !== undefined && max !== undefined && max > min;
    const invalid =
      typeof value === "number" &&
      ((min !== undefined && value < min) ||
        (max !== undefined && value > max) ||
        (field.type === "integer" && !Number.isInteger(value)));
    return (
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          {title}
          {bounded && (
            <span className="text-muted-foreground font-mono text-xs">
              {min} – {max}
            </span>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-4">
          {bounded && (
            <Slider
              id={sliderId}
              min={min}
              max={max}
              step={numericStep(field)}
              value={[
                typeof value === "number"
                  ? Math.max(min, Math.min(max, value))
                  : min,
              ]}
              disabled={disabled}
              onValueChange={([next]) => update(next)}
              aria-labelledby={id + "-label"}
              aria-describedby={description ? sliderId + "-desc" : undefined}
            />
          )}
          <Input
            {...common}
            type="number"
            inputMode={field.type === "number" ? "decimal" : "numeric"}
            step={field.type === "integer" ? 1 : "any"}
            min={min}
            max={max}
            aria-invalid={invalid}
            className={cn(
              "tool-field-input font-mono tabular-nums",
              bounded && "w-24 max-w-[46%] shrink-0"
            )}
            value={typeof value === "number" ? value : ""}
            onChange={(event) =>
              update(
                Number.isFinite(event.target.valueAsNumber)
                  ? event.target.valueAsNumber
                  : props.isRequired
                    ? null
                    : undefined
              )
            }
          />
        </div>
        {hint && <div id={sliderId + "-desc"}>{hint}</div>}
      </div>
    );
  }

  if (field.type !== "string")
    return <CollectionField {...props} field={field} />;
  const text =
    typeof value === "object" && value !== null
      ? JSON.stringify(value)
      : String((value as string | number | boolean) ?? "");
  const sensitive =
    /^(password|passphrase|secret|token|apiKey|privateKey|secretKey)$/i.test(
      fieldKey
    ) ||
    (fieldKey === "key" &&
      !idPrefix.includes("headers-") &&
      /key|secret/i.test(description ?? "")) ||
    (fieldKey === "input" && /password/i.test(description ?? ""));
  const multiline =
    /^(input|source|comparison|body|payload|svg|publicKey|privateKey|customClaims|document|pipeline|headers|queryParams|faqs|entries|urls)$/.test(
      fieldKey
    ) ||
    /[\r\n]/.test(text) ||
    /json (array|object)|one per line/i.test(description ?? "");
  const fallback = typeof field.default === "string" ? field.default : "";
  const color =
    /color\d*$|^(background|foreground)$/i.test(fieldKey) &&
    /^#[\da-f]{6}$/i.test(text || fallback);
  const stringProps = {
    ...common,
    value: text,
    maxLength: field.maxLength,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => update(event.target.value),
  };
  const offerZones =
    !sensitive && ["fromTimezone", "toTimezone", "timezone"].includes(fieldKey);
  const masked = sensitive && !visible;
  return (
    <div className="min-w-0 space-y-1.5">
      {title}
      <div className="flex min-w-0 items-start gap-1.5">
        {color && (
          <input
            type="color"
            aria-label={label}
            value={text || fallback}
            className="tool-swatch"
            disabled={disabled}
            onChange={(e) => update(e.target.value)}
          />
        )}
        {offerZones && (
          <datalist id={id + "-zones"}>
            {zones?.map((z) => (
              <option key={z} value={z} />
            ))}
          </datalist>
        )}
        {multiline && !masked ? (
          <Textarea
            {...stringProps}
            rows={fieldKey === "input" ? 5 : 3}
            className="tool-field-input resize-y font-mono leading-relaxed"
          />
        ) : (
          <Input
            {...stringProps}
            list={offerZones ? id + "-zones" : undefined}
            onFocus={
              offerZones && !zones
                ? () => setZones(supportedZones())
                : undefined
            }
            type={masked ? "password" : "text"}
            autoComplete={sensitive ? "new-password" : "off"}
            className={cn(
              "tool-field-input",
              (color || sensitive || fieldKey === "url") && "font-mono"
            )}
            // A password input strips line breaks. Keep a pasted multiline key
            // intact and require revealing it before editing individual lines.
            readOnly={masked && /[\r\n]/.test(text)}
            onPaste={
              masked
                ? (event) => {
                    const pasted = event.clipboardData.getData("text");
                    if (/[\r\n]/.test(pasted)) {
                      event.preventDefault();
                      update(pasted);
                    }
                  }
                : undefined
            }
          />
        )}
        {sensitive && (
          <RevealButton
            label={label}
            visible={visible}
            disabled={disabled}
            onClick={() => setVisible(!visible)}
          />
        )}
      </div>
      {hint}
    </div>
  );
}
