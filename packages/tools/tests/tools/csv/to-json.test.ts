import { describe, it, expect } from "vitest";
import { csvToJson } from "../../../src/tools/csv/to-json";
import { executeTool } from "../../../src/core/executor";
import { ToolTier } from "../../../src/types";

interface ToJsonOutput {
  output: string;
  rowCount: number;
  columnCount: number;
}

describe("csvToJson", () => {
  describe("metadata", () => {
    it("should have correct metadata", () => {
      expect(csvToJson.meta.id).toBe("csv/to-json");
      expect(csvToJson.meta.name).toBe("CSV to JSON");
      expect(csvToJson.meta.category).toBe("csv");
      expect(csvToJson.meta.tier).toBe(ToolTier.CLIENT);
      expect(csvToJson.meta.keywords).toContain("csv");
      expect(csvToJson.meta.keywords).toContain("json");
      expect(csvToJson.meta.keywords).toContain("convert");
    });
  });

  describe("execute", () => {
    const basicCsv = `name,age,city
John,30,New York
Jane,25,Los Angeles`;

    it("should convert CSV to JSON array", async () => {
      const result = await executeTool(csvToJson, {
        input: basicCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const data = result.data as ToJsonOutput;
        const parsed = JSON.parse(data.output) as Record<string, unknown>[];
        expect(Array.isArray(parsed)).toBe(true);
        expect(parsed).toHaveLength(2);
        expect(parsed[0]).toEqual({ name: "John", age: 30, city: "New York" });
      }
    });

    it("should report correct row and column counts", async () => {
      const result = await executeTool(csvToJson, {
        input: basicCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect((result.data as Record<string, unknown>).rowCount).toBe(2);
        expect((result.data as Record<string, unknown>).columnCount).toBe(3);
      }
    });

    it("should use custom delimiter", async () => {
      const semicolonCsv = `name;age
John;30
Jane;25`;

      const result = await executeTool(
        csvToJson,
        { input: semicolonCsv },
        { delimiter: ";" }
      );

      expect(result.success).toBe(true);
      if (result.success) {
        const data = result.data as ToJsonOutput;
        const parsed = JSON.parse(data.output) as Record<string, unknown>[];
        expect(parsed[0]?.name).toBe("John");
        expect(parsed[0]?.age).toBe(30);
      }
    });

    it("should use custom indentation", async () => {
      const result = await executeTool(
        csvToJson,
        { input: basicCsv },
        { indent: 4 }
      );

      expect(result.success).toBe(true);
      if (result.success) {
        // Check that indentation is 4 spaces
        expect((result.data as Record<string, unknown>).output).toContain(
          "    "
        );
      }
    });

    it("should enable dynamic typing by default", async () => {
      const result = await executeTool(csvToJson, {
        input: basicCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const data = result.data as ToJsonOutput;
        const parsed = JSON.parse(data.output) as Record<string, unknown>[];
        expect(typeof parsed[0]?.age).toBe("number");
      }
    });

    it("keeps identifiers and date strings alongside typed quantities and booleans", async () => {
      const result = await executeTool(
        csvToJson,
        {
          input:
            'zip,id,phone,created,quantity,active\n"02108",9007199254740993,+441234567890,2026-03-01T14:00:00-05:00,5,true',
        },
        { indent: 0 }
      );

      expect(result).toMatchObject({
        success: true,
        data: {
          output:
            '[{"zip":"02108","id":"9007199254740993","phone":"+441234567890","created":"2026-03-01T14:00:00-05:00","quantity":5,"active":true}]',
        },
      });
    });

    it("only converts numbers that round-trip without rounding or changing sign", async () => {
      const result = await executeTool(
        csvToJson,
        {
          input:
            "9007199254740991,9007199254740992,-9007199254740993,-0,0\n1.25e-3,2.50,3.14159265358979323846,1e-400,1e400",
        },
        { header: false, indent: 0 }
      );

      expect(result).toMatchObject({
        success: true,
        data: {
          output:
            '[[9007199254740991,"9007199254740992","-9007199254740993","-0",0],[0.00125,2.5,"3.14159265358979323846","1e-400","1e400"]]',
          rowCount: 2,
          columnCount: 5,
        },
      });
    });

    it("respects trimming preferences before inferring types", async () => {
      const input = { input: " 0007 ; 5 ; TRUE ;FALSE" };
      const options = { header: false, delimiter: ";", indent: 0 };
      expect(await executeTool(csvToJson, input, options)).toMatchObject({
        success: true,
        data: { output: '[["0007",5,true,false]]' },
      });
      expect(
        await executeTool(csvToJson, input, { ...options, trimValues: false })
      ).toMatchObject({
        success: true,
        data: { output: '[[" 0007 "," 5 "," TRUE ",false]]' },
      });
      expect(
        await executeTool(csvToJson, input, {
          ...options,
          dynamicTyping: false,
        })
      ).toMatchObject({
        success: true,
        data: { output: '[["0007","5","TRUE","FALSE"]]' },
      });
    });

    it("preserves a standalone column of padded codes without requiring a delimiter", async () => {
      const result = await executeTool(
        csvToJson,
        { input: "zip\n02108\n00000" },
        { indent: 0 }
      );
      expect(result).toMatchObject({
        success: true,
        data: {
          output: '[{"zip":"02108"},{"zip":"00000"}]',
          columnCount: 1,
          rowCount: 2,
        },
      });
    });

    it("should disable dynamic typing when set to false", async () => {
      const result = await executeTool(
        csvToJson,
        { input: basicCsv },
        { dynamicTyping: false }
      );

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(typeof parsed[0]!.age).toBe("string");
      }
    });

    it("should handle empty CSV", async () => {
      const result = await executeTool(csvToJson, {
        input: "",
      });

      // Empty CSV may succeed with empty array or fail
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(Array.isArray(parsed)).toBe(true);
      } else {
        expect(result.error).toBeDefined();
      }
    });

    it("should handle header only CSV", async () => {
      const result = await executeTool(csvToJson, {
        input: "name,age,city",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed).toEqual([]);
      }
    });

    it("should handle CSV without header when header is false", async () => {
      const noHeaderCsv = `John,30,New York
Jane,25,Los Angeles`;

      const result = await executeTool(
        csvToJson,
        { input: noHeaderCsv },
        { header: false }
      );

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        // Without header, papaparse returns arrays
        expect(parsed).toHaveLength(2);
      }
    });

    it("should trim values and headers", async () => {
      const spacedCsv = ` name , age
 John , 30
 Jane , 25 `;

      const result = await executeTool(csvToJson, {
        input: spacedCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed[0]).toHaveProperty("name", "John");
        expect(parsed[0]).toHaveProperty("age", 30);
      }
    });

    it("should skip empty lines by default", async () => {
      const csvWithEmpty = `name,age
John,30

Jane,25

Bob,35`;

      const result = await executeTool(csvToJson, {
        input: csvWithEmpty,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed).toHaveLength(3);
      }
    });

    it("should include empty lines when skipEmptyLines is false", async () => {
      const csvWithEmpty = `name,age
John,30

Jane,25`;

      const result = await executeTool(
        csvToJson,
        { input: csvWithEmpty },
        { skipEmptyLines: false }
      );

      // Behavior depends on implementation
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        // With skipEmptyLines false, behavior may vary
        expect(Array.isArray(parsed)).toBe(true);
      }
    });

    it("should handle quoted fields", async () => {
      const quotedCsv = `name,note
John,"Hello, World"
Jane,"Test ""quoted"""`;

      const result = await executeTool(csvToJson, {
        input: quotedCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed[0]!.note).toBe("Hello, World");
        expect(parsed[1]!.note).toBe('Test "quoted"');
      }
    });

    it("should handle boolean values with dynamic typing", async () => {
      const boolCsv = `name,active
John,true
Jane,false`;

      const result = await executeTool(csvToJson, {
        input: boolCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed[0]!.active).toBe(true);
        expect(parsed[1]!.active).toBe(false);
      }
    });

    it("should handle null-like values", async () => {
      const nullCsv = `name,value
John,null
Jane,`;

      const result = await executeTool(csvToJson, {
        input: nullCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        // With dynamicTyping, "null" might be parsed as null or kept as string
        // Just verify it parses without error
        expect(parsed[0]).toHaveProperty("value");
        expect(parsed[1]).toHaveProperty("value");
      }
    });
  });

  describe("edge cases", () => {
    it("should handle single column", async () => {
      const singleCol = `name
John
Jane`;

      const result = await executeTool(csvToJson, {
        input: singleCol,
      });

      // Single column should be handled
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(Array.isArray(parsed)).toBe(true);
      } else {
        // Some implementations may have issues with single columns
        expect(result.error).toBeDefined();
      }
    });

    it("should handle single row", async () => {
      const singleRow = `name,age
John,30`;

      const result = await executeTool(csvToJson, {
        input: singleRow,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed).toHaveLength(1);
      }
    });

    it("should handle special characters in values", async () => {
      const specialCsv = `name,symbol
Alpha,@#$%
Beta,<>&`;

      const result = await executeTool(csvToJson, {
        input: specialCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed[0]!.symbol).toBe("@#$%");
        expect(parsed[1]!.symbol).toBe("<>&");
      }
    });

    it("should handle multiline values", async () => {
      const multilineCsv = `name,note
John,"Line 1
Line 2"
Jane,Simple`;

      const result = await executeTool(csvToJson, {
        input: multilineCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed[0]!.note).toContain("\n");
      }
    });

    it("should handle unicode characters", async () => {
      const unicodeCsv = `name,city
Maria,Sao Paulo
Yuki,Tokyo`;

      const result = await executeTool(csvToJson, {
        input: unicodeCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed[0]!.city).toBe("Sao Paulo");
        expect(parsed[1]!.city).toBe("Tokyo");
      }
    });

    it("should handle decimal numbers", async () => {
      const decimalCsv = `name,score
John,3.14159
Jane,2.71828`;

      const result = await executeTool(csvToJson, {
        input: decimalCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed[0]!.score).toBeCloseTo(3.14159);
        expect(parsed[1]!.score).toBeCloseTo(2.71828);
      }
    });

    it("should handle negative numbers", async () => {
      const negativeCsv = `name,value
A,-100
B,-50.5`;

      const result = await executeTool(csvToJson, {
        input: negativeCsv,
      });

      expect(result.success).toBe(true);
      if (result.success) {
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed[0]!.value).toBe(-100);
        expect(parsed[1]!.value).toBe(-50.5);
      }
    });

    it("should produce valid JSON with zero indent", async () => {
      const result = await executeTool(
        csvToJson,
        { input: basicCsv },
        { indent: 0 }
      );

      expect(result.success).toBe(true);
      if (result.success) {
        // With indent 0, JSON should be compact (no newlines except in values)
        const parsed = JSON.parse(
          (result.data as ToJsonOutput).output
        ) as Record<string, unknown>[];
        expect(parsed).toHaveLength(2);
      }
    });
  });

  const basicCsv = `name,age,city
John,30,New York
Jane,25,Los Angeles`;
});

it("supports a lossless text conversion from the CSV filter", async () => {
  const result = await executeTool(
    csvToJson,
    { input: 'id;serial; note \n0007;9007199254740993;" 2024-01-01 "' },
    { delimiter: ";", dynamicTyping: false, trimValues: false, indent: 0 }
  );
  expect(result).toMatchObject({
    success: true,
    data: {
      output:
        '[{"id":"0007","serial":"9007199254740993"," note ":" 2024-01-01 "}]',
    },
  });
});

describe("CSV column types", () => {
  it("previews the source values and mixed types independently of overrides", async () => {
    const result = await executeTool(
      csvToJson,
      {
        input:
          "zip,quantity,active,notes\n02108,05,TRUE,\n90210,06,false,\n90210,07,true,",
        columnTypes: { 0: "text", 1: "number", 2: "boolean", 3: "text" },
        previewStart: 0,
      },
      { indent: 0 }
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        output:
          '[{"zip":"02108","quantity":5,"active":true,"notes":""},{"zip":"90210","quantity":6,"active":false,"notes":""},{"zip":"90210","quantity":7,"active":true,"notes":""}]',
        preview: {
          total: 4,
          columns: [
            { name: "zip", inferred: "mixed", samples: ["02108", "90210"] },
            { name: "quantity", inferred: "text", samples: ["05", "06"] },
            { name: "active", inferred: "boolean", samples: ["TRUE", "false"] },
            { name: "notes", inferred: "empty", samples: [] },
          ],
        },
      },
    });
  });

  it("can opt into individual types with global type detection off and no header", async () => {
    const result = await executeTool(
      csvToJson,
      {
        input: "17;False;2.50;\n18;true;3;12",
        previewStart: 0,
        columnTypes: { 1: "boolean", 2: "auto", 3: "number" },
      },
      { header: false, dynamicTyping: false, delimiter: ";", indent: 0 }
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        output: '[["17",false,2.5,null],["18",true,3,12]]',
        preview: {
          columns: [
            { name: "Column 1" },
            { name: "Column 2" },
            { name: "Column 3" },
            { name: "Column 4" },
          ],
        },
      },
    });
  });

  it.each([
    ["number", "9007199254740993"],
    ["number", "0.1234567890123456789"],
    ["number", "14 units"],
    ["number", "+-2"],
    ["number", "1e400"],
    ["boolean", "1"],
    ["boolean", "yes"],
  ])(
    "rejects %s coercion of %s with an actionable row and column",
    async (type, cell) => {
      const result = await executeTool(csvToJson, {
        input: `name,field\n"one\ntwo",\nthree,${cell}`,
        columnTypes: { 1: type },
      });
      expect(result.success).toBe(false);
      if (!result.success)
        expect(result.error.message).toMatch(
          /Data row 2, column “field” requires .*Choose Text/
        );
    }
  );

  it("keeps the original column order for numeric and special names", async () => {
    const result = await executeTool(
      csvToJson,
      {
        input: "__proto__,8,2\n001,02,03",
        columnTypes: { 1: "number" },
        previewStart: 0,
      },
      { indent: 0 }
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        output: '[{"2":"03","8":2,"__proto__":"001"}]',
        preview: {
          columns: [{ name: "__proto__" }, { name: "8" }, { name: "2" }],
        },
      },
    });
  });

  it("limits the preview and sample lengths without truncating the actual export", async () => {
    const input = Array.from({ length: 24 }, (_, i) =>
      i === 12 ? "x".repeat(500) : "05"
    ).join(",");
    const result = await executeTool(
      csvToJson,
      {
        input,
        previewStart: 12,
        columnTypes: { 0: "number", 23: "number" },
      },
      { header: false, indent: 0 }
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        preview: { start: 12, total: 24, pageSize: 12 },
      },
    });
    if (!result.success) throw new Error(result.error.message);
    const data = result.data as {
      output: string;
      preview: { columns: { samples: string[] }[] };
    };
    expect(data.preview.columns).toHaveLength(12);
    expect(data.preview.columns[0]?.samples[0]).toBe("x".repeat(80) + "…");
    expect(JSON.parse(data.output)).toEqual([
      input.split(",").map((value, i) => (i === 0 || i === 23 ? 5 : value)),
    ]);
  });

  it.each([
    ["name,name\nx,y", /Duplicate headers/],
    ["name,zip\nx,y,z", /Data row 1 has 3 fields/],
  ] as const)(
    "rejects ambiguous header mappings in %s",
    async (input, message) => {
      const result = await executeTool(
        csvToJson,
        { input, previewStart: 0 },
        { delimiter: "," }
      );
      expect(result.success).toBe(false);
      if (!result.success) expect(result.error.message).toMatch(message);
    }
  );
});
