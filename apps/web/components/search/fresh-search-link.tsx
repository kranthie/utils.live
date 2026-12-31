import { useLocale, useTranslations } from "next-intl";

// A retired search module cannot load in the current document. Open the
// locale homepage directly, leaving the query and any draft in this tab.
export function FreshSearchLink(): React.ReactElement {
  const locale = useLocale();
  const t = useTranslations("editor.recovery");
  return (
    <a
      href={"/" + locale}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary inline-flex min-h-11 items-center px-3 underline underline-offset-4"
    >
      {t("open")}
    </a>
  );
}
