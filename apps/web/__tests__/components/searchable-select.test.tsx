import { fireEvent, render, screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SearchableSelect } from "@/components/forms/searchable-select";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));

describe("SearchableSelect", () => {
  const scrollProperty = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "scrollIntoView"
  );
  beforeAll(() => {
    HTMLElement.prototype.scrollIntoView = vi.fn();
    // The option list measures its height in a browser; jsdom has no layout.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      }
    );
  });
  afterAll(() => {
    if (scrollProperty) {
      Object.defineProperty(
        HTMLElement.prototype,
        "scrollIntoView",
        scrollProperty
      );
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    }
    vi.unstubAllGlobals();
  });
  it.each([
    { clearable: true, expected: null },
    { clearable: false, expected: "seconds" },
  ])(
    "respects clearable=$clearable when reselecting the current option",
    async ({ clearable, expected }) => {
      const onChange = vi.fn();
      render(
        <SearchableSelect
          label="Unit"
          options={[{ value: "seconds", label: "Seconds" }]}
          value="seconds"
          clearable={clearable}
          searchable={false}
          onChange={onChange}
        />
      );
      fireEvent.click(screen.getByRole("combobox", { name: "Unit" }));
      fireEvent.click(await screen.findByRole("option", { name: "Seconds" }));
      expect(onChange).toHaveBeenCalledWith(expected);
    }
  );
});
