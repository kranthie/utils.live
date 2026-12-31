import { expect, it, describe } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  csvDeduplicator,
  csvDiff,
  csvFormatter,
  csvMerge,
  csvSort,
  csvToTsv,
  csvViewer,
  csvFilter,
  csvToJson,
  csvToXml,
  csvToYaml,
} from "../../../src/tools/csv";

describe("CSV record integrity", () => {
  it("preserves header positions and empty trailing cells when formatting", async () => {
    const result = await executeTool(
      csvFormatter,
      { input: "9,3,3,\n a ,b,c," },
      { trimValues: false }
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        output: '"9","3","3",""\r\n" a ","b","c",""',
        rowCount: 1,
        columnCount: 4,
      },
    });
  });

  it("retains header-only input and counts columns without headers", async () => {
    expect(await executeTool(csvFormatter, { input: "id" })).toMatchObject({
      data: { output: '"id"', rowCount: 0, columnCount: 1 },
    });
    expect(
      await executeTool(csvFormatter, { input: "a,b\nc,d" }, { header: false })
    ).toMatchObject({ data: { rowCount: 2, columnCount: 2 } });
  });

  it("refuses malformed quoted fields", async () => {
    expect(
      await executeTool(csvFormatter, { input: 'id,note\n1,"unfinished' })
    ).toMatchObject({ success: false, error: { code: "CSV_PARSE_ERROR" } });
  });

  it("sorts decimal keys exactly, leaves other fields untouched and puts blanks last", async () => {
    const input =
      "id,code,date\n,007,2024-12-01\n9007199254740993,009,2024-05-01T01:02:03Z\n9007199254740992,001,TRUE\n0.10000000000000001,0.40,YES\n0.1,003,0002";
    expect(
      await executeTool(csvSort, { input }, { numeric: true, column: "id" })
    ).toMatchObject({
      data: {
        output:
          "id,code,date\r\n0.1,003,0002\r\n0.10000000000000001,0.40,YES\r\n9007199254740992,001,TRUE\r\n9007199254740993,009,2024-05-01T01:02:03Z\r\n,007,2024-12-01",
      },
    });
  });

  it("keeps equal values stable and nonnumeric values at the end in descending order", async () => {
    const input = "A,x\nB,02\nC,2.0\nD,3\nE,";
    expect(
      await executeTool(
        csvSort,
        { input },
        { header: false, numeric: true, column: "1", order: "desc" }
      )
    ).toMatchObject({ data: { output: "D,3\r\nB,02\r\nC,2.0\r\nA,x\r\nE," } });
  });

  it.each(["id,id\n1,2", "item,name\n1,a"])(
    "rejects unknown or ambiguous sort columns",
    async (input) => {
      expect(
        await executeTool(csvSort, { input }, { column: "id" })
      ).toMatchObject({ success: false, error: { code: "CSV_PARSE_ERROR" } });
    }
  );

  it("merges columns from both sources even when the first row is unmatched", async () => {
    const result = await executeTool(
      csvMerge,
      { input1: "id,name\n01,Cat\n02,Dog", input2: "id,age\n02,7\n03,8" },
      { strategy: "join", joinColumn: "id" }
    );
    expect(result).toMatchObject({
      data: {
        output: "id,name,age\r\n01,Cat,\r\n02,Dog,7\r\n03,,8",
        rowCount: 3,
        columnCount: 3,
      },
    });
  });

  it("aligns reordered headers before deduplicating", async () => {
    const result = await executeTool(
      csvMerge,
      { input1: "2,1,__proto__\na,b,c", input2: "1,__proto__,2\nb,c,a" },
      { deduplicateRows: true }
    );
    expect(result).toMatchObject({
      data: { output: "2,1,__proto__\r\na,b,c", rowCount: 1, columnCount: 3 },
    });
  });

  it("reports mismatched headers and offers the union strategy", async () => {
    const pair = { input1: "id,name", input2: "id,plan\n1,paid" };
    const result = await executeTool(csvMerge, pair);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.message).toMatch(/union/i);
    expect(
      await executeTool(csvMerge, pair, { strategy: "union" })
    ).toMatchObject({
      data: { output: "id,name,plan\r\n1,,paid", rowCount: 1 },
    });
  });

  it("compares header-only files", async () => {
    expect(
      await executeTool(csvDiff, { input1: "id,name", input2: "id,plan" })
    ).toMatchObject({
      data: {
        identical: false,
        headerDiff: { added: ["plan"], removed: ["name"], common: ["id"] },
      },
    });
  });

  it("identifies conflicting non-key columns instead of overwriting them", async () => {
    const pair = { input1: "id,name\n1,old", input2: "id,name\n1,new" };
    const result = await executeTool(csvMerge, pair, {
      strategy: "join",
      joinColumn: "id",
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.message).toContain('Conflicting column "name"');
  });

  it.each([
    ["id,name\n2,X\n2,Y", /duplicate key at data rows 1 and 2/],
    ["id,name\n ,Y", /blank key at data row 1/],
    ["user,name\n2,X", /not found/],
    ["id,id\n2,X", /duplicate column/],
    ["id,name\n2,X,extra", /data row 1 has 3 fields/],
    ['id,name\n2,"X', /unterminated/],
  ])(
    "rejects ambiguous or malformed records for keyed comparisons and joins",
    async (input2, message) => {
      const pair = { input1: "id,amount\n2,5", input2 };
      for (const result of [
        await executeTool(csvMerge, pair, {
          strategy: "join",
          joinColumn: "id",
        }),
        await executeTool(csvDiff, pair, { keyColumn: "id" }),
      ]) {
        expect(result).toMatchObject({
          success: false,
          error: {
            code: "CSV_PARSE_ERROR",
          },
        });
        if (!result.success) expect(result.error.message).toMatch(message);
      }
    }
  );

  it("rejects a sparse union that would generate more than five million cells", async () => {
    const input1 = Array.from({ length: 10000 }, (_, i) => "field" + i).join(
      ","
    );
    const input2 = "id\n" + "1\n".repeat(500);
    expect(
      await executeTool(csvMerge, { input1, input2 }, { strategy: "union" })
    ).toMatchObject({ success: false, error: { code: "LIMIT_SIZE" } });
  });

  it("rejects an ambiguous or incomplete deduplication key", async () => {
    for (const input of ["id,ID\nA,B", "name,id\nAda", "name,code\nAda,2"]) {
      expect(
        await executeTool(csvDeduplicator, { input }, { keyColumns: ["id"] })
      ).toMatchObject({ success: false, error: { code: "CSV_PARSE_ERROR" } });
    }
  });

  it("distinguishes tuple boundaries and compares every column in whole-row mode", async () => {
    const input = "a,b\nA\0B,C\nA,B\0C\nA,B\0C,extra";
    expect(await executeTool(csvDeduplicator, { input })).toMatchObject({
      data: { output: input, uniqueCount: 3 },
    });
  });

  it("escapes real CRLF, tabs and literal backslashes distinctly in a TSV", async () => {
    const input = 'id,note\r\n1,"a\r\nb\t\\t\\n"';
    expect(await executeTool(csvToTsv, { input })).toMatchObject({
      data: { output: "id\tnote\n1\ta\\r\\nb\\t\\\\t\\\\n", rowCount: 2 },
    });
    expect(
      await executeTool(csvToTsv, { input }, { escapeMode: "space" })
    ).toMatchObject({ data: { output: "id\tnote\n1\ta b \\t\\n" } });
  });

  it.each(["\n", "\r\n", "\r"])(
    "keeps explicit empty records and ignores blank physical lines with %j",
    async (newline) => {
      const input =
        "\uFEFF" + ["id", "alpha", '""', "", "omega", ""].join(newline);
      const expected = 'id\r\nalpha\r\n""\r\nomega';
      expect(
        await executeTool(csvFormatter, { input }, { quotes: false })
      ).toMatchObject({
        data: { output: expected, rowCount: 3, columnCount: 1 },
      });
      expect(
        await executeTool(csvFormatter, { input: expected }, { quotes: false })
      ).toMatchObject({ data: { output: expected, rowCount: 3 } });
      expect(
        await executeTool(csvSort, { input }, { column: "id" })
      ).toMatchObject({
        data: { rowCount: 3, output: 'id\r\n""\r\nalpha\r\nomega' },
      });
      expect(await executeTool(csvDeduplicator, { input })).toMatchObject({
        data: {
          output: 'id\nalpha\n""\nomega',
          originalCount: 3,
          duplicatesRemoved: 0,
        },
      });
      expect(await executeTool(csvToTsv, { input })).toMatchObject({
        data: { rowCount: 4, output: "id\nalpha\n\nomega" },
      });
      expect(
        await executeTool(csvDiff, {
          input1: input,
          input2: "id\nalpha\nomega",
        })
      ).toMatchObject({ data: { identical: false } });
      expect(
        await executeTool(csvMerge, { input1: input, input2: "id" })
      ).toMatchObject({ data: { rowCount: 3, output: expected } });
    }
  );

  it("does not remove a blank line inside a quoted cell while detecting a delimiter", async () => {
    const input = 'name;note\n\nA;"one\n\ntwo"\n\nB;next';
    expect(
      await executeTool(csvFormatter, { input }, { quotes: false })
    ).toMatchObject({
      data: { output: 'name,note\r\nA,"one\n\ntwo"\r\nB,next', rowCount: 2 },
    });
  });

  it("counts the first and final empty records in a headerless file", async () => {
    const input = '""\nvalue\n""';
    expect(
      await executeTool(
        csvFormatter,
        { input },
        { header: false, quotes: false }
      )
    ).toMatchObject({ data: { rowCount: 3, output: '""\r\nvalue\r\n""' } });
  });

  it("treats an explicit empty record as a blank key in keyed comparisons", async () => {
    const pair = { input1: 'id\n""', input2: "id\nalpha" };
    expect(await executeTool(csvDiff, pair, { keyColumn: "id" })).toMatchObject(
      { success: false, error: { code: "CSV_PARSE_ERROR" } }
    );
    expect(
      await executeTool(csvMerge, pair, { strategy: "join", joinColumn: "id" })
    ).toMatchObject({ success: false, error: { code: "CSV_PARSE_ERROR" } });
  });

  it("keeps explicit empty records through the viewer, filter and JSON handoff", async () => {
    const input = 'id\n007\n""\n\n9007199254740993\n';
    expect(await executeTool(csvViewer, { input })).toMatchObject({
      data: { rowCount: 3, rows: [["007"], [""], ["9007199254740993"]] },
    });
    const filtered = await executeTool<{ output: string }>(csvFilter, {
      input,
    });
    if (!filtered.success) throw new Error(filtered.error.message);
    expect(filtered.data.output).toBe('id\r\n007\r\n""\r\n9007199254740993');
    expect(
      await executeTool(
        csvToJson,
        { input: filtered.data.output, columnTypes: { "0": "text" } },
        { indent: 0 }
      )
    ).toMatchObject({
      data: {
        rowCount: 3,
        output: '[{"id":"007"},{"id":""},{"id":"9007199254740993"}]',
      },
    });
    expect(
      await executeTool(
        csvToJson,
        { input: "id\nA\n\nB" },
        { skipEmptyLines: false, indent: 0 }
      )
    ).toMatchObject({
      data: { rowCount: 3, output: '[{"id":"A"},{"id":null},{"id":"B"}]' },
    });
  });
  it("keeps padded identifiers, large IDs and timestamp text when inferring types", async () => {
    const input = 'code\n007\n""\n9007199254740993\n2026-02-01T01:00:00Z';
    expect(await executeTool(csvToYaml, { input })).toMatchObject({
      data: {
        rowCount: 4,
        output:
          "- code: '007'\n- code: null\n- code: '9007199254740993'\n- code: '2026-02-01T01:00:00Z'\n",
      },
    });
    const result = await executeTool<{ output: string; rowCount: number }>(
      csvToXml,
      { input }
    );
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.rowCount).toBe(4);
    expect(result.data.output.match(/<code>.*?<\/code>/g)).toEqual([
      "<code>007</code>",
      "<code></code>",
      "<code>9007199254740993</code>",
      "<code>2026-02-01T01:00:00Z</code>",
    ]);
  });
  it("uses valid names for headerless XML and rejects normalized heading collisions", async () => {
    const result = await executeTool<{ output: string }>(
      csvToXml,
      { input: "a,b\nc,d" },
      { header: false }
    );
    if (!result.success) throw new Error(result.error.message);
    expect(result.data.output).toContain("<column2>d</column2>");
    expect(
      await executeTool(csvToXml, { input: "first name,first_name\na,b" })
    ).toMatchObject({ success: false, error: { code: "CSV_PARSE_ERROR" } });
    for (const tool of [csvToXml, csvToYaml])
      expect(await executeTool(tool, { input: "a,b\n1,2,3" })).toMatchObject({
        success: false,
        error: { code: "CSV_PARSE_ERROR" },
      });
  });

  it("never runs adjacent fields together when the delimiter input is cleared", async () => {
    const input = "name;id\nBeta;7\nAlpha;8";
    expect(
      await executeTool(csvFilter, { input }, { delimiter: "" })
    ).toMatchObject({ data: { output: "name;id\r\nBeta;7\r\nAlpha;8" } });
    expect(
      await executeTool(csvSort, { input }, { delimiter: "", column: "name" })
    ).toMatchObject({ data: { output: "name;id\r\nAlpha;8\r\nBeta;7" } });
    expect(
      await executeTool(
        csvFormatter,
        { input },
        { delimiter: "", quotes: false }
      )
    ).toMatchObject({ data: { output: "name,id\r\nBeta,7\r\nAlpha,8" } });
  });
});
