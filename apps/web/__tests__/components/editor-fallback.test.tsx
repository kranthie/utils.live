import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EditorFallback } from "@/components/editor/editor-fallback";

describe("EditorFallback keyboard navigation", () => {
  it("allows native navigation in read-only mode and Shift+Tab from editable text", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <EditorFallback value="" readOnly onChange={onChange} />
    );
    const input = screen.getByRole("textbox");
    expect(fireEvent.keyDown(input, { key: "Tab" })).toBe(true);
    rerender(<EditorFallback value="" onChange={onChange} />);
    expect(fireEvent.keyDown(input, { key: "Tab", shiftKey: true })).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(fireEvent.keyDown(input, { key: "Tab" })).toBe(false);
    expect(onChange).toHaveBeenCalledWith("  ");
  });
});
