import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const index = { tools: [{ name: "JSON Formatter" }], categories: [] };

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
    const { rerender } = render(<GlobalSearch locale="fr" />);
    expect(fetchIndex).not.toHaveBeenCalled();
    keyboard.isSearchOpen = true;
    rerender(<GlobalSearch locale="fr" />);
    await screen.findByText("JSON Formatter");
    expect(fetchIndex).toHaveBeenCalledWith("/fr/search-index.json");
    keyboard.isSearchOpen = false;
    rerender(<GlobalSearch locale="fr" />);
    keyboard.isSearchOpen = true;
    rerender(<GlobalSearch locale="fr" />);
    expect(screen.getByText("JSON Formatter")).toBeDefined();
    expect(fetchIndex).toHaveBeenCalledTimes(1);
  });

  it("retries after a missing or invalid index", async () => {
    keyboard.isSearchOpen = true;
    fetchIndex.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetchIndex.mockResolvedValueOnce(Response.json({}));
    fetchIndex.mockResolvedValueOnce(Response.json(index));
    render(<GlobalSearch locale="en" />);
    fireEvent.click(await screen.findByText("error"));
    await waitFor(() => expect(fetchIndex).toHaveBeenCalledTimes(2));
    fireEvent.click(await screen.findByText("error"));
    await screen.findByText("JSON Formatter");
    expect(fetchIndex).toHaveBeenCalledTimes(3);
  });
});
