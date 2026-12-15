import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { usePinnedTools } from "@/hooks/use-pinned-tools";

const key = "utils.live:pinned-tools";
const defaults = [
  "json/formatter",
  "math/prime-factorization",
  "datetime/unix-timestamp",
  "identifiers/uuid-v4-generator",
];

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  cleanup();
});

describe("Pinned tool IDs", () => {
  it("renders the defaults on the server and restores an intentionally empty list on the client", () => {
    localStorage.setItem(key, "[]");
    function Pins(): React.ReactElement {
      return <span>{usePinnedTools().pinnedIds.join(",")}</span>;
    }
    expect(renderToString(<Pins />)).toBe(
      "<span>" + defaults.join(",") + "</span>"
    );
    expect(renderHook(usePinnedTools).result.current.pinnedIds).toEqual([]);
  });

  it("syncs every panel, keeps pin order and never drops another pin", () => {
    const first = renderHook(usePinnedTools);
    const second = renderHook(usePinnedTools);
    expect(first.result.current.pinnedIds).toEqual(defaults);
    expect(localStorage.getItem(key)).toBeNull();
    const additions = Array.from({ length: 15 }, (_, n) => "text/tool-" + n);
    act(() => {
      for (const id of additions) first.result.current.togglePin(id);
      second.result.current.togglePin("json/formatter");
    });
    const expected = [...defaults.slice(1), ...additions];
    expect(first.result.current.pinnedIds).toEqual(expected);
    expect(second.result.current.pinnedIds).toEqual(expected);
    expect(localStorage.getItem(key)).toBe(JSON.stringify(expected));
    act(() => {
      for (const id of expected) first.result.current.togglePin(id);
    });
    expect(localStorage.getItem(key)).toBe("[]");
    expect(second.result.current.pinnedIds).toEqual([]);
  });

  it("reflects another tab's changes and restores defaults after clearing site data", () => {
    const view = renderHook(usePinnedTools);
    act(() => {
      localStorage.setItem(key, '["text/diff"]');
      window.dispatchEvent(new StorageEvent("storage", { key }));
    });
    expect(view.result.current.pinnedIds).toEqual(["text/diff"]);
    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(view.result.current.pinnedIds).toEqual(defaults);
  });

  it("rejects private URL fragments, query strings, malformed IDs and duplicates", () => {
    const invalid = [
      "../private",
      "https://example.com",
      "json/formatter?input=secret",
      "json/formatter#document",
      "json/formatter/input",
      "json/" + "a".repeat(100),
    ];
    localStorage.setItem(
      key,
      JSON.stringify([...invalid, null, {}, 1, "text/diff", "text/diff"])
    );
    const view = renderHook(usePinnedTools);
    expect(view.result.current.pinnedIds).toEqual(["text/diff"]);
    act(() => {
      for (const id of invalid) view.result.current.togglePin(id);
      view.result.current.togglePin("json/path-query");
    });
    expect(localStorage.getItem(key)).toBe('["text/diff","json/path-query"]');
  });

  it.each(["{", "null", "{}"])("recovers from invalid JSON data %s", (raw) => {
    localStorage.setItem(key, raw);
    const view = renderHook(usePinnedTools);
    expect(view.result.current.pinnedIds).toEqual(defaults);
    act(() => view.result.current.togglePin("text/diff"));
    expect(view.result.current.pinnedIds).toEqual([...defaults, "text/diff"]);
  });

  it.each(["getItem", "setItem"] as const)(
    "keeps changes in this tab when storage blocks %s",
    (method) => {
      const blocked = vi
        .spyOn(Storage.prototype, method)
        .mockImplementation(() => {
          throw new Error("unavailable");
        });
      const view = renderHook(usePinnedTools);
      act(() => view.result.current.togglePin("text/diff"));
      expect(renderHook(usePinnedTools).result.current.pinnedIds).toEqual([
        ...defaults,
        "text/diff",
      ]);
      blocked.mockRestore();
      expect(localStorage.getItem(key)).toBeNull();
      act(() => view.result.current.togglePin("json/formatter"));
      expect(localStorage.getItem(key)).toBe(
        JSON.stringify([...defaults.slice(1), "text/diff"])
      );
    }
  );
});
