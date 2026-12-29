"use client";

import { memo } from "react";
import { useTranslations } from "next-intl";
import {
  fieldGuide,
  outputGuide,
  type FieldGuide,
} from "@/lib/tools/field-reference";
import type { SchemaField } from "@/lib/tools/form-schema";
import "@/styles/field-reference.css";

function range({ lower, upper }: NonNullable<FieldGuide["limits"]>): string {
  if (lower === undefined) return "≤ " + upper;
  if (upper === undefined) return "≥ " + lower;
  if (lower === upper) return String(lower);
  return lower + " – " + upper;
}

function Rows({ rows }: { rows: FieldGuide[] }): React.ReactElement {
  const t = useTranslations("tools.reference");
  return (
    <dl>
      {rows.map(
        ({
          key,
          description,
          title,
          type,
          required,
          initial,
          currentYear,
          limits,
          choices,
          pattern,
          children,
        }) => {
          const fallback =
            title && title.toLowerCase() !== key.split(".").pop()?.toLowerCase()
              ? title
              : null;
          const info = description ?? fallback;
          const list = choices?.map((item) => <code key={item}>{item}</code>);
          return (
            <div key={key} className="field-row">
              <dt>
                <code>{key}</code>
                <span>
                  {type}
                  {required
                    ? " · " + t("required")
                    : initial === undefined && !currentYear
                      ? " · " + t("optional")
                      : ""}
                </span>
              </dt>
              <dd>
                {info && <p>{info}</p>}
                {(initial !== undefined ||
                  limits ||
                  currentYear ||
                  pattern) && (
                  <div className="field-limits">
                    {(initial !== undefined || currentYear) && (
                      <span>
                        {t("defaultValue")}{" "}
                        <code>{currentYear ? t("currentYear") : initial}</code>
                      </span>
                    )}
                    {limits && (
                      <span>
                        {limits.kind === "range"
                          ? t("range") + " "
                          : limits.kind === "length"
                            ? t("length") + " "
                            : t("itemCount") + " "}
                        <code>{range(limits)}</code>
                      </span>
                    )}
                    {pattern && (
                      <span>
                        {t("pattern")} <code>{pattern}</code>
                      </span>
                    )}
                  </div>
                )}
                {list &&
                  list.length > 0 &&
                  (list.length <= 4 ? (
                    <div className="field-choices">
                      <span>{t("allowed")}</span>
                      {list}
                    </div>
                  ) : (
                    <details>
                      <summary>
                        {t("allowed")} <span>{list.length}</span>
                      </summary>
                      <div className="field-choices">{list}</div>
                    </details>
                  ))}
              </dd>
              {children?.length ? (
                <dd className="field-nested">
                  <details>
                    <summary>
                      {t("nested")} <span>{children.length}</span>
                    </summary>
                    <Rows rows={children} />
                  </details>
                </dd>
              ) : null}
            </div>
          );
        }
      )}
    </dl>
  );
}

interface Props {
  id: string;
  input?: SchemaField;
  options?: SchemaField;
  output?: SchemaField;
  sample: string;
}

export const FieldReference = memo(function FieldReference({
  id,
  input,
  options,
  output,
  sample,
}: Props): React.ReactElement {
  const t = useTranslations("tools.reference");
  const result = outputGuide(output, sample, id);
  const sections = [
    { title: t("inputFields"), rows: fieldGuide(input, id) },
    { title: t("options"), rows: fieldGuide(options) },
    { title: t("outputFields"), rows: result.rows },
  ];
  return (
    <div className="field-reference">
      {sections.map(
        ({ title, rows }) =>
          rows.length > 0 && (
            <details open={rows.length <= 3} key={title}>
              <summary>
                {title} <span>{rows.length}</span>
              </summary>
              <Rows rows={rows} />
            </details>
          )
      )}
      {result.summary && (
        <div className="field-output">
          <span>{t("output")}</span>
          <p>{result.summary}</p>
        </div>
      )}
    </div>
  );
});
