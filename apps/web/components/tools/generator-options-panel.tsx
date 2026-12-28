"use client";

import { useTranslations } from "next-intl";
import { BookOpen, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
import type { SchemaField, Values } from "@/lib/tools/form-schema";
import { FieldList } from "./schema-field-renderer";

interface FieldPanelProps {
  isExecuting?: boolean;
  modeSwitch?: React.ReactNode;
  onLoadSample?: () => void;
  onReset: () => void;
  hasChanges: boolean;
}

interface FormPanelProps extends FieldPanelProps {
  inputSchema: SchemaField;
  inputValues: Values;
  onInputChange: (values: Values) => void;
  optionsSchema?: SchemaField;
  optionValues?: Values;
  onOptionChange?: (values: Values) => void;
}

export function FormPanel({
  inputSchema,
  optionsSchema,
  inputValues,
  optionValues,
  onInputChange,
  onOptionChange,
  ...panel
}: FormPanelProps): React.ReactElement {
  const t = useTranslations("tools.shell");
  const ready = useHydrated();
  const disabled = !ready || panel.isExecuting;
  return (
    <FieldPanel {...panel}>
      <FieldList
        schema={inputSchema}
        values={inputValues}
        idPrefix={panel.modeSwitch ? "field-" : "gen-"}
        disabled={disabled}
        onChange={onInputChange}
      />
      {optionsSchema?.properties &&
        Object.keys(optionsSchema.properties).length > 0 &&
        onOptionChange &&
        optionValues && (
          <div className="form-options mt-5 space-y-4 border-t pt-4">
            <p className="section-label text-muted-foreground">
              {t("options")}
            </p>
            <FieldList
              schema={optionsSchema}
              values={optionValues}
              idPrefix="config-"
              disabled={disabled}
              onChange={onOptionChange}
            />
          </div>
        )}
    </FieldPanel>
  );
}

export function FieldPanel({
  children,
  isExecuting = false,
  modeSwitch,
  onLoadSample,
  onReset,
  hasChanges,
}: FieldPanelProps & { children: React.ReactNode }): React.ReactElement {
  const t = useTranslations("tools.shell");
  const input = useTranslations("editor.input");
  const ready = useHydrated();
  const disabled = !ready || isExecuting;
  const action = modeSwitch ? input("clearAriaLabel") : t("resetToDefaults");
  const Icon = modeSwitch ? Trash2 : RotateCcw;
  return (
    <div className="editor-wrapper">
      <div className="editor-header">
        {modeSwitch ?? (
          <span className="editor-header-title">{t("configureLabel")}</span>
        )}
        <div className="editor-header-actions">
          {onLoadSample && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onLoadSample}
              disabled={disabled}
              className="editor-compact-action gap-1 px-1.5"
              aria-label={input("loadSampleAriaLabel")}
              title={input("loadSampleAriaLabel")}
            >
              <BookOpen className="editor-action-icon" />
              <span>{input("sampleButton")}</span>
            </Button>
          )}
          {hasChanges && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="w-11"
              disabled={disabled}
              aria-label={action}
              title={action}
            >
              <Icon className="size-4" />
            </Button>
          )}
        </div>
      </div>
      <div className="form-pane">{children}</div>
    </div>
  );
}
