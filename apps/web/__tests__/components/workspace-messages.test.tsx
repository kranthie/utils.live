import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider, useLocale, useTranslations } from "next-intl";
import { expect, it } from "vitest";
import { WorkspaceMessages } from "@/components/providers/workspace-messages";

function Labels(): React.ReactElement {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <p>
      {[
        locale,
        t("editor.copy"),
        t("tools.shell.input"),
        t("tools.local.title"),
      ].join(" ")}
    </p>
  );
}

it("keeps the locale and common labels when moving between workspaces", () => {
  const renderTool = (title: string): React.ReactElement => (
    <NextIntlClientProvider
      locale="es"
      timeZone="UTC"
      messages={{
        editor: { copy: "Copiar" },
        tools: { shell: { input: "Entrada" } },
      }}
    >
      <WorkspaceMessages groups={{ local: { title } }}>
        <Labels />
      </WorkspaceMessages>
    </NextIntlClientProvider>
  );
  const { rerender } = render(renderTool("Archivo"));
  expect(screen.getByText("es Copiar Entrada Archivo")).toBeInTheDocument();
  rerender(renderTool("Texto"));
  expect(screen.getByText("es Copiar Entrada Texto")).toBeInTheDocument();
});
