import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { useRecentTools, useRecordRecentTool } from "@/hooks/use-recent-tools";

const key = "utils.live:recent-tools";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("Recent tool IDs", () => {
  it("keeps the ten most recent unique tools in visit order", () => {
    const view = renderHook(useRecentTools);
    const open = renderHook((id: string) => useRecordRecentTool(id), {
      initialProps: "json/formatter",
    });
    for (let n = 0; n < 11; n++) open.rerender("tool/page-" + n);
    open.rerender("tool/page-5");
    expect(view.result.current.recentIds).toEqual(
      [5, 10, 9, 8, 7, 6, 4, 3, 2, 1].map((n) => "tool/page-" + n)
    );
    act(() => view.result.current.clearRecentTools());
    expect(localStorage.getItem(key)).toBeNull();
    expect(view.result.current.recentIds).toEqual([]);
  });

  it("uses an empty server snapshot and responds to other tabs", () => {
    localStorage.setItem(key, '["json/formatter"]');
    function History(): React.ReactElement {
      return <span>{useRecentTools().recentIds.join(",")}</span>;
    }
    expect(renderToString(<History />)).toBe("<span></span>");
    const view = renderHook(useRecentTools);
    expect(view.result.current.recentIds).toEqual(["json/formatter"]);
    act(() => {
      localStorage.removeItem(key);
      window.dispatchEvent(new StorageEvent("storage", { key }));
    });
    expect(view.result.current.recentIds).toEqual([]);
  });

  it.each(["{", "null", "{}", "false", " ".repeat(4096)])(
    "recovers from malformed history",
    (raw) => {
      localStorage.setItem(key, raw);
      const view = renderHook(useRecentTools);
      expect(view.result.current.recentIds).toEqual([]);
      renderHook(() => useRecordRecentTool("json/formatter"));
      expect(view.result.current.recentIds).toEqual(["json/formatter"]);
    }
  );

  it("ignores path traversal, URLs, query strings and non-string values", () => {
    localStorage.setItem(
      key,
      JSON.stringify([
        "../logout",
        "https://example.org",
        null,
        1,
        {},
        "json/formatter?input=secret",
        "json/formatter",
        "json/formatter",
      ])
    );
    const view = renderHook(useRecentTools);
    renderHook(() => useRecordRecentTool("json/formatter#data"));
    expect(view.result.current.recentIds).toEqual(["json/formatter"]);
    renderHook(() => useRecordRecentTool("json/to-csv"));
    expect(localStorage.getItem(key)).toBe('["json/to-csv","json/formatter"]');
  });

  it("turning off recents erases history and prevents future writes", () => {
    const view = renderHook(useRecentTools);
    renderHook(() => useRecordRecentTool("json/formatter"));
    act(() => view.result.current.setRememberRecentTools(false));
    expect(view.result.current.rememberRecentTools).toBe(false);
    renderHook(() => useRecordRecentTool("json/to-csv"));
    expect(localStorage.getItem(key)).toBeNull();
    expect(view.result.current.recentIds).toEqual([]);
    act(() => view.result.current.setRememberRecentTools(true));
    renderHook(() => useRecordRecentTool("json/path-query"));
    expect(view.result.current.recentIds).toEqual(["json/path-query"]);
  });

  it.each(["getItem", "setItem"] as const)(
    "keeps working if storage rejects %s",
    (method) => {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("unavailable");
      });
      const view = renderHook(useRecentTools);
      renderHook(() => useRecordRecentTool("json/formatter"));
      expect(view.result.current.recentIds).toEqual([]);
    }
  );
});
