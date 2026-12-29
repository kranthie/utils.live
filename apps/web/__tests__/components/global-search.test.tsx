import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { GlobalSearch } from "@/components/search/global-search";
import type { SearchIndex } from "@/lib/search-data";

const keyboard = vi.hoisted(() => ({
  isSearchOpen: false,
  setSearchOpen: vi.fn(),
}));
vi.mock("@/components/providers/keyboard-provider", () => ({
  useKeyboard: () => keyboard,
}));

vi.mock("@/components/search/search-command", () => ({
  SearchCommand: ({
    index,
    onRetry,
  }: {
    index: SearchIndex | "loading" | "error";
    onRetry: () => void;
  }) =>
    typeof index === "string" ? (
      <button onClick={onRetry}>{index}</button>
    ) : (
      <div>{index.tools[0]?.name}</div>
    ),
}));

const index: SearchIndex = {
  tools: [
    {
      id: "json/formatter",
      name: "JSON Formatter",
      category: "json",
      description: "Format JSON.",
      icon: "{}",
      keywords: ["format"],
    },
  ],
  categories: [{ id: "json", name: "JSON", icon: "{}" }],
};

function Palette({ locale }: { locale: string }): React.ReactElement {
  return (
    <NextIntlClientProvider locale={locale} messages={{}} timeZone="UTC">
      <GlobalSearch />
    </NextIntlClientProvider>
  );
}

describe("GlobalSearch", () => {
  const fetchIndex = vi.fn<typeof fetch>();
  beforeEach(() => {
    keyboard.isSearchOpen = false;
    fetchIndex.mockReset();
    vi.stubGlobal("fetch", fetchIndex);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("loads the localized catalog on first open and reuses it when reopened", async () => {
    fetchIndex.mockResolvedValue(Response.json(index));
    const { rerender } = render(<Palette locale="fr" />);
    expect(fetchIndex).not.toHaveBeenCalled();
    keyboard.isSearchOpen = true;
    rerender(<Palette locale="fr" />);
    await screen.findByText("JSON Formatter");
    expect(fetchIndex).toHaveBeenCalledWith(
      "/fr/search-index.json",
      expect.objectContaining({
        credentials: "omit",
        referrerPolicy: "no-referrer",
      })
    );
    keyboard.isSearchOpen = false;
    rerender(<Palette locale="fr" />);
    keyboard.isSearchOpen = true;
    rerender(<Palette locale="fr" />);
    expect(screen.getByText("JSON Formatter")).toBeDefined();
    expect(fetchIndex).toHaveBeenCalledTimes(1);
  });

  it("deduplicates concurrent requests and shares a retry across subscribers", async () => {
    keyboard.isSearchOpen = true;
    fetchIndex.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetchIndex.mockResolvedValueOnce(Response.json(index));
    render(
      <>
        <Palette locale="es" />
        <Palette locale="es" />
      </>
    );

    const retry = await screen.findAllByText("error");
    expect(retry).toHaveLength(2);
    expect(fetchIndex).toHaveBeenCalledTimes(1);
    fireEvent.click(retry[0]!);
    expect(await screen.findAllByText("JSON Formatter")).toHaveLength(2);
    expect(fetchIndex).toHaveBeenCalledTimes(2);
  });

  it("keeps retry available for a language without a bundled catalog", async () => {
    keyboard.isSearchOpen = true;
    fetchIndex.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetchIndex.mockResolvedValueOnce(Response.json({}));
    fetchIndex.mockResolvedValueOnce(Response.json(index));
    render(<Palette locale="de" />);
    fireEvent.click(await screen.findByText("error"));
    await waitFor(() => expect(fetchIndex).toHaveBeenCalledTimes(2));
    fireEvent.click(await screen.findByText("error"));
    await screen.findByText("JSON Formatter");
    expect(fetchIndex).toHaveBeenCalledTimes(3);
  });
});
