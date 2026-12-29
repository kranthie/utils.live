import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import GlobalError from "@/app/global-error";
import LocaleError from "@/app/[locale]/error";
import Missing from "@/app/[locale]/not-found";
import MarketingError from "@/app/[locale]/(marketing)/error";
import DirectoryError from "@/app/[locale]/tools/error";
import ToolError from "@/app/[locale]/tools/[category]/[tool]/error";
import labels from "@/messages/en.json";

vi.mock("next/navigation", () => ({
  usePathname: () => "/en/tools/json/formatter",
}));

function withMessages(children: React.ReactNode): React.ReactElement {
  // The locale layout deliberately leaves server-only messages out.
  const { errors, editor, tools, common } = labels;
  return (
    <NextIntlClientProvider
      locale="en"
      timeZone="UTC"
      messages={{ errors, editor, tools, common }}
    >
      {children}
    </NextIntlClientProvider>
  );
}

describe("Page recovery", () => {
  it("can render a standalone document if the root layout fails", () => {
    const html = renderToStaticMarkup(
      <GlobalError error={new Error("sensitive input")} reset={vi.fn()} />
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.documentElement.lang).toBe("en");
    expect(doc.querySelector("h1")?.textContent).toBe("Something went wrong");
    expect(doc.querySelector("h1")?.getAttribute("tabindex")).toBe("-1");
    expect(doc.querySelector("a")?.getAttribute("href")).toBe("/en/tools");
    expect(doc.querySelector("button")?.textContent).toBe("Try again");
    expect(html).not.toContain("sensitive input");
  });
  for (const [route, Fallback] of [
    ["locale", LocaleError],
    ["marketing", MarketingError],
    ["directory", DirectoryError],
    ["tool", ToolError],
  ] as const) {
    it("can retry a " + route + " failure with client messages alone", () => {
      const reset = vi.fn();
      render(
        withMessages(
          <Fallback error={new Error("sensitive input")} reset={reset} />
        )
      );
      expect(
        screen.getByRole("heading", { name: "Something went wrong" })
      ).toHaveFocus();
      expect(screen.queryByText("sensitive input")).toBeNull();
      expect(
        screen.getByRole("link", { name: "Browse tools" })
      ).toHaveAttribute("href", "/en/tools");
      expect(screen.getByRole("link", { name: "Go home" })).toHaveAttribute(
        "href",
        "/en"
      );
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      expect(reset).toHaveBeenCalledTimes(1);
    });
  }
  it("retains the fresh-tab option on an interrupted module load", () => {
    const error = Object.assign(new Error(), { name: "ChunkLoadError" });
    render(withMessages(<ToolError error={error} reset={vi.fn()} />));
    const link = screen.getByRole("link", { name: "Open fresh tab" });
    expect(link).toHaveAttribute("href", "/en/tools/json/formatter");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
  it("offers the same recovery choices inside a locale", () => {
    render(withMessages(<Missing />));
    expect(
      screen.getByRole("heading", { name: "Page not found" })
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "JSON Formatter" })
    ).toHaveAttribute("href", "/en/tools/json/formatter");
  });
});
