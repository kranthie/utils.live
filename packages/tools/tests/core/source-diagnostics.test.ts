import { describe, expect, it } from "vitest";
import { extractJsonErrorPosition } from "../../src/core/errors";
import { executeTool } from "../../src/core/executor";
import { csvValidator } from "../../src/tools/csv/validator";
import { csvValidator as textCsvValidator } from "../../src/tools/validation/csv-validator";
import { jsonFormatter } from "../../src/tools/json/formatter";
import { jsonValidator } from "../../src/tools/json/validator";
import { jsonValidator as textJsonValidator } from "../../src/tools/validation/json-validator";

describe("JSON source locations", () => {
  const source =
    '{\r\n  "repeat": "wrong",\r\n  "nested": {"repeat": wrong}\r\n}';
  it("locates an unquoted token even if an engine gives no numeric position", () => {
    expect(extractJsonErrorPosition("Invalid JSON", source)).toEqual({
      line: 3,
      column: 24,
    });
  });
  it("maps UTF-16 offsets across CRLF and preceding surrogate pairs", () => {
    const text = '["🚀",\r\n  "🚀"  false]';
    expect(
      extractJsonErrorPosition(`At position ${text.indexOf("false")}`, text)
    ).toEqual({ line: 2, column: 9 });
  });
  it("retains exact parse locations in serialized formatter errors", async () => {
    const result = await executeTool(jsonFormatter, { input: source });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.message).toContain("Invalid JSON");
      expect(JSON.parse(JSON.stringify(result.error))).toEqual({
        code: "JSON_PARSE_ERROR",
        message: result.error.message,
        line: 3,
        column: 24,
      });
    }
  });
  it.each([jsonValidator, textJsonValidator])(
    "$meta.id locates the offending nested value",
    async (tool) => {
      const result = await executeTool(tool, { input: source });
      if (!result.success) throw new Error(result.error.message);
      expect(result.data).toMatchObject({ line: 3, column: 24 });
    }
  );
});

describe("CSV source locations", () => {
  it.each([csvValidator, textCsvValidator])(
    "$meta.id preserves original locations across quoted records",
    async (tool) => {
      const input =
        '\uFEFFid,note\r\n1,"same, ""same""\r\nsame"\r\n2,"same, value",extra\r\n3\r\n4,fine';
      const result = await executeTool(tool, { input });
      if (!result.success) throw new Error(result.error.message);
      expect(result.data).toMatchObject({
        sourceDiagnostics: [
          { line: 4, column: 17 },
          { line: 5, column: 2 },
        ],
      });
      if (tool === csvValidator)
        expect(result.data).toMatchObject({
          errors: [{ code: "TooManyFields" }, { code: "TooFewFields" }],
        });
    }
  );
  it.each([csvValidator, textCsvValidator])(
    "$meta.id locates the start of an unterminated quoted field",
    async (tool) => {
      const result = await executeTool(tool, {
        input: 'id,note\nx,fine\ny,"line one\nline two',
      });
      if (!result.success) throw new Error(result.error.message);
      expect(result.data).toMatchObject({
        sourceDiagnostics: [{ line: 3, column: 3 }],
      });
    }
  );
  it("accounts for skipped empty records and an explicit delimiter", async () => {
    const result = await executeTool(
      csvValidator,
      { input: 'id;note\r\n\r\n1;"two;\r\nlines";extra\r\n2;ok' },
      { delimiter: ";" }
    );
    if (!result.success) throw new Error(result.error.message);
    expect(result.data).toMatchObject({
      sourceDiagnostics: [{ line: 4, column: 8 }],
    });
  });
  it("keeps original leading lines when the text validator trims its input", async () => {
    const result = await executeTool(textCsvValidator, {
      input: "\n\nid,note\na,ok\nb,ok,extra\nc,ok",
    });
    if (!result.success) throw new Error(result.error.message);
    expect(result.data).toMatchObject({
      sourceDiagnostics: [{ line: 5, column: 6 }],
    });
  });
});
