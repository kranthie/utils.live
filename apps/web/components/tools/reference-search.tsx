"use client";

import { useRef } from "react";
import "@/styles/reference.css";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SchemaField, Values } from "@/lib/tools/form-schema";
import { CompactOption } from "./compact-option";
import { jumpToPanel } from "./tool-layout";

const prompts: Record<string, string> = {
  "reference/emoji-reference": "🚀, U+1F680",
  "reference/country-code-reference": "JP, JPN, +81",
  "reference/language-code-reference": "en, eng",
  "reference/currency-code-reference": "EUR, €",
  "reference/keyboard-shortcuts-reference": "Ctrl+C, Cmd+C",
  "network/http-headers-reference": "Content-Type",
  "misc/mime-type-reference": ".png, image/png",
  "misc/html-entity-reference": "©, &copy;",
};
const names: Record<string, string> = {
  vscode: "VS Code",
  git: "Git",
  cors: "CORS",
};
function choice(value: unknown): string {
  const key = String(value);
  return names[key] ?? key.replace(/^./, (c) => c.toUpperCase());
}

export function ReferenceSearch({
  toolId,
  schema,
  values,
  onChange,
  disabled,
}: {
  toolId: string;
  schema: SchemaField;
  values: Values;
  onChange: (next: Values) => void;
  disabled: boolean;
}): React.ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const t = useTranslations("common.actions");
  const fields = schema.properties ?? {};
  const key = fields.search ? "search" : "filter";
  const group = fields.app ? "app" : "category";
  const field = fields[group];
  const label = fields[key]?.description || t("search");
  const filter = values[key];
  const query = typeof filter === "string" ? filter : "";
  const prompt = values.app === "git" ? "git log" : prompts[toolId];
  const update = (next: string): void => onChange({ ...values, [key]: next });
  return (
    <>
      <div
        id="panel-input"
        className="relative min-w-0 flex-[1_1_18rem] scroll-mt-20 max-sm:basis-full"
        tabIndex={-1}
      >
        <Search
          aria-hidden="true"
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          ref={input}
          type="search"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-label={label}
          aria-controls="panel-output"
          title={label}
          placeholder={prompt ? t("search") + " · " + prompt : label}
          disabled={disabled}
          value={query}
          className="h-11 truncate rounded-lg pl-10 text-base md:text-sm [&::-webkit-search-cancel-button]:hidden"
          style={{ paddingInlineEnd: query ? "2.75rem" : "0.5rem" }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey) return;
            if (e.key === "Enter") {
              e.preventDefault();
              jumpToPanel("output");
            }
          }}
          onChange={(e) => update(e.currentTarget.value)}
        />
        {query && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground absolute top-0 right-0 size-11"
            onClick={() => {
              update("");
              input.current?.focus();
            }}
            aria-label={t("clear")}
            title={t("clear")}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {field?.enum && (
        <CompactOption
          option={[group, { ...field, enumNames: field.enum.map(choice) }]}
          values={values}
          disabled={disabled}
          modified={
            values[group] !== undefined && values[group] !== field.default
          }
          onChange={onChange}
          onReset={() => onChange({ ...values, [group]: field.default })}
        />
      )}
    </>
  );
}
