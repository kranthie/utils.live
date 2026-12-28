"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Braces, ChevronDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  fieldName,
  isRecord,
  newItem,
  resolveField,
  type SchemaField,
} from "@/lib/tools/form-schema";
import {
  FieldList,
  SchemaFieldRenderer,
  type SchemaFieldRendererProps,
} from "./schema-field-renderer";

// Bulk paste, unions and free-form maps all use the same explicit JSON edit.
// Only apply a completed draft. A malformed paste leaves the original intact.
function JsonEdit({
  label,
  value,
  field,
  disabled,
  apply,
}: {
  label: string;
  value: unknown;
  field: SchemaField;
  disabled?: boolean;
  apply: (next: unknown) => void;
}): React.ReactElement {
  const t = useTranslations("tools.fields");
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(false);
  const title = t("edit", { name: label });
  function commit(): void {
    let next: unknown;
    try {
      next = JSON.parse(draft);
      if (
        (field.type === "array" && !Array.isArray(next)) ||
        (field.type === "object" && !isRecord(next))
      ) {
        setError(true);
        return;
      }
    } catch {
      setError(true);
      return;
    }
    apply(next);
    dialog.current?.close();
  }
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        aria-label={title}
        title={title}
        disabled={disabled}
        className="text-muted-foreground gap-1 px-2 font-mono text-xs"
        onClick={() => {
          setDraft(
            JSON.stringify(
              value === undefined ? newItem(field) : value,
              null,
              2
            )
          );
          setError(false);
          dialog.current?.showModal();
        }}
      >
        <Braces className="size-3.5" aria-hidden />
        JSON
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={id}
        onClose={() => setDraft("")}
        className="bg-popover text-popover-foreground fixed inset-0 m-auto w-[min(32rem,calc(100%_-_2rem))] rounded-xl border p-5 shadow-lg backdrop:bg-black/50"
      >
        <label
          className="block text-base font-semibold"
          htmlFor={id + "-input"}
          id={id}
        >
          {title}
        </label>
        <Textarea
          id={id + "-input"}
          spellCheck={false}
          autoComplete="off"
          className="my-3 h-[min(45svh,20rem)] font-mono"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(false);
          }}
          aria-invalid={error}
        />
        {error && (
          <p role="alert" className="text-destructive mb-3 text-sm">
            {t("invalid")}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => dialog.current?.close()}
          >
            {t("cancel")}
          </Button>
          <Button type="button" onClick={commit} disabled={disabled}>
            {t("apply")}
          </Button>
        </div>
      </dialog>
    </>
  );
}

export function CollectionField({
  fieldKey,
  field,
  value,
  disabled,
  depth = 0,
  idPrefix = "",
  definitions,
  isRequired,
  onChange,
}: SchemaFieldRendererProps): React.ReactElement {
  const t = useTranslations("tools.fields");
  const action = useTranslations("tools.formAction");
  const label = fieldName(fieldKey, field);
  const prefix = idPrefix + fieldKey + "-";
  const items: unknown[] = Array.isArray(value) ? value : [];
  const isList = field.type === "array" && !!field.items;
  const item = field.items && resolveField(field.items, definitions);
  const update = (next: unknown): void => onChange(fieldKey, next);
  const nested = { disabled, depth: depth + 1, definitions };
  // Avoid recursively mounting an unbounded tree from a pasted document.
  const bounded = depth < 5 && items.length <= 100;
  const rows = bounded && isList && item && item.type !== undefined;
  const record = bounded && field.type === "object" && field.properties;
  const [expanded, setExpanded] = useState(
    depth === 0 && isRequired && fieldKey === "root"
  );
  const caption =
    record && isRecord(value) && typeof value.title === "string"
      ? value.title.trim()
      : "";
  const heading = (
    <span className="tool-field-label shrink-0">
      {label}
      {isRequired && field.default === undefined && (
        <span aria-hidden="true" className="text-destructive ml-1">
          *
        </span>
      )}
      {isList && (
        <span className="bg-muted text-muted-foreground ml-2 rounded px-1.5 py-0.5 font-mono text-xs">
          {items.length}
        </span>
      )}
    </span>
  );
  const preview = typeof value === "undefined" ? "" : JSON.stringify(value);
  return (
    <div role="group" aria-label={label} className="min-w-0">
      <div
        className={
          "flex min-w-0 items-center justify-between gap-1" +
          (record ? "" : " flex-wrap")
        }
      >
        {record ? (
          <button
            type="button"
            className="flex min-h-10 max-w-full min-w-0 cursor-pointer items-center gap-1.5 text-left"
            id={idPrefix + fieldKey}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronDown
              className={"size-4 shrink-0 " + (expanded ? "" : "-rotate-90")}
            />
            {heading}
            {!expanded && caption && (
              <span className="text-muted-foreground truncate text-sm font-normal">
                {caption}
              </span>
            )}
          </button>
        ) : (
          heading
        )}
        <JsonEdit
          label={label}
          value={value}
          disabled={disabled}
          field={field}
          apply={update}
        />
      </div>
      {field.description && (
        <p className="tool-field-help mb-2">{field.description}</p>
      )}
      {record && expanded && (
        <div className="my-2 border-l-2 pl-3">
          <FieldList
            schema={field}
            values={isRecord(value) ? value : {}}
            idPrefix={prefix}
            onChange={update}
            {...nested}
          />
        </div>
      )}
      {rows && item && (
        <div className="space-y-1.5">
          {items.map((entry, index) => {
            const rowLabel =
              label === "Entries"
                ? "Entry"
                : label === "Items"
                  ? "Item"
                  : label;
            const name = rowLabel + " " + (index + 1);
            const title = item.type === "object" || item.type === "array";
            return (
              <div key={index} className="flex min-w-0 items-start gap-1">
                {!title && (
                  <span
                    className="text-muted-foreground min-w-5 pt-3 font-mono text-xs tabular-nums"
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                )}
                <div
                  className={
                    title ? "min-w-0 flex-1" : "list-value min-w-0 flex-1"
                  }
                >
                  <SchemaFieldRenderer
                    {...nested}
                    idPrefix={prefix}
                    fieldKey={String(index)}
                    field={{ ...item, title: name }}
                    value={entry}
                    isRequired={false}
                    onChange={(_, next) =>
                      update(items.map((v, i) => (i === index ? next : v)))
                    }
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("remove", { name })}
                  title={action("remove")}
                  className="text-muted-foreground hover:text-destructive size-11 shrink-0 md:size-10"
                  disabled={disabled}
                  onClick={() => update(items.filter((_, i) => i !== index))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            );
          })}
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={t("add", { name: label })}
            className="text-primary mt-1 max-w-full gap-1.5"
            disabled={
              disabled || items.length >= Math.min(100, field.maxItems ?? 100)
            }
            onClick={() => {
              update([...items, newItem(item)]);
              requestAnimationFrame(() => {
                const control = document.getElementById(prefix + items.length);
                control?.focus();
                if (control?.getAttribute("aria-expanded") === "false")
                  control.click();
              });
            }}
          >
            <Plus className="size-3.5" aria-hidden />
            {action("add")}
          </Button>
        </div>
      )}
      {!record && !rows && preview && (
        <code className="bg-muted block max-h-24 overflow-auto rounded-md p-2 text-xs wrap-anywhere whitespace-pre-wrap">
          {preview.slice(0, 300)}
          {preview.length > 300 ? "…" : ""}
        </code>
      )}
    </div>
  );
}
