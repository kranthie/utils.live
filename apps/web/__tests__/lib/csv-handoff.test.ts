import { expect, it } from "vitest";
import { getCsvHandoff } from "@/lib/tools/csv-handoff";

it("passes the full CSV instead of the viewer's truncated table", () => {
  const csv = "id;label\n0007;hello\n0008;world";
  expect(
    getCsvHandoff("csv/viewer", csv, "... (1 more rows)", {
      delimiter: ";",
      limit: 1,
    })
  ).toEqual({
    destination: "csv/filter",
    input: csv,
    options: { delimiter: ";", header: true, filter: "" },
  });
});

it("passes only the filtered output with its dialect and string-preserving conversion", () => {
  expect(
    getCsvHandoff("csv/filter", "original", "0008; world ", {
      delimiter: ";",
      header: false,
    })
  ).toEqual({
    destination: "csv/to-json",
    input: "0008; world ",
    options: {
      delimiter: ";",
      header: false,
      dynamicTyping: false,
      trimValues: false,
    },
  });
});

it("skips unrelated tools and empty data", () => {
  expect(getCsvHandoff("csv/filter", "source", "", {})).toBeUndefined();
  expect(getCsvHandoff("csv/viewer", "", "preview", {})).toBeUndefined();
  expect(getCsvHandoff("json/minify", "{}", "{}", {})).toBeUndefined();
});
