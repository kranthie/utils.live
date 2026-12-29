import { expect, it } from "vitest";
import { getAllTools } from "@utils-live/tools";
import { getTool } from "@/lib/tools/get-tool";
import { fieldGuide, outputGuide } from "@/lib/tools/field-reference";

function tool(
  category: string,
  slug: string
): NonNullable<ReturnType<typeof getTool>> {
  const page = getTool(category, slug);
  if (!page) throw new Error("Missing " + slug);
  return page;
}

it("does not confuse false, zero, an empty string and an omitted value", () => {
  const rows = fieldGuide({
    properties: {
      number: { type: "number", default: 0 },
      binary: { type: "boolean", default: false },
      title: { type: "string", default: "" },
      key: { type: "string" },
      secret: { type: "string", default: "example-only" },
    },
    required: ["number", "binary", "title", "key"],
  });
  expect(rows.map((x) => x.initial)).toEqual([
    "0",
    "false",
    '""',
    undefined,
    undefined,
  ]);
  expect(rows.map((x) => x.required)).toEqual([
    false,
    false,
    false,
    true,
    false,
  ]);
  expect(JSON.stringify(rows)).not.toContain("example-only");
});

it("keeps literal form values distinct from escaped whitespace", () => {
  const guide = fieldGuide({
    properties: {
      append: { default: "\n" },
      escaped: { default: "\\n" },
      prefix: { default: " " },
      language: { default: "yaml" },
      object: { default: { title: "Example", secret: "excluded" } },
    },
  });
  expect(guide.map((x) => x.initial)).toEqual([
    '"\\n"',
    "\\n",
    '" "',
    "yaml",
    '{"title":"Example"}',
  ]);
});

it("uses real keys in lists and stops at recursive references", () => {
  const rss = fieldGuide(tool("feeds", "rss-generator").inputSchema);
  expect(
    rss.find((r) => r.key === "items")?.children?.map((c) => c.key)
  ).toContain("items[].title");
  const root = fieldGuide(tool("diagram", "mind-map-editor").inputSchema)[0]!;
  expect(root.type).toBe("object");
  expect(root.children?.find((c) => c.key === "root.children")).toMatchObject({
    type: "object[]",
    children: undefined,
  });
});

it("keeps private control state and the build year out of the reference", () => {
  const id = "datetime/holiday-lookup";
  const rows = fieldGuide(tool("datetime", "holiday-lookup").inputSchema, id);
  expect(rows[0]).toMatchObject({
    key: "year",
    initial: undefined,
    currentYear: true,
    limits: { lower: 1900, upper: 2100 },
  });
  const csv = fieldGuide(tool("csv", "to-json").inputSchema, "csv/to-json");
  expect(csv.map((r) => r.key)).toEqual(["input", "columnTypes"]);
  expect(csv[1]?.choices).toContain("boolean");
});

it("lists actual report fields and avoids internal conversion details", () => {
  const validator = tool("json", "validator");
  const details = outputGuide(
    validator.outputSchema,
    validator.examples[0]!.output
  );
  expect(details.rows.find((r) => r.key === "valid")).toMatchObject({
    type: "boolean",
    required: true,
  });
  expect(details.rows.find((r) => r.key === "error")).toMatchObject({
    required: false,
  });
  const regex = tool("regex", "regex-tester");
  expect(
    fieldGuide(regex.optionsSchema).find((r) => r.key === "pattern")?.initial
  ).toBe(String.raw`\w+`);
  const csv = tool("csv", "to-json");
  expect(outputGuide(csv.outputSchema, csv.examples[0]!.output).rows).toEqual(
    []
  );
});

it("can describe the input of every registered tool", () => {
  for (const { meta } of getAllTools()) {
    const [category, name] = meta.id.split("/");
    const { inputSchema, optionsSchema, outputSchema, examples } = tool(
      category!,
      name!
    );
    const input = fieldGuide(inputSchema, meta.id);
    expect(input.length, meta.id).toBeGreaterThan(0);
    const result = outputGuide(outputSchema, examples[0]!.output, meta.id);
    expect(!!(result.rows.length || result.summary), meta.id).toBe(true);
    const groups = [...input, ...fieldGuide(optionsSchema), ...result.rows];
    expect(
      groups.every((r) => !!r.key && !!r.type),
      meta.id
    ).toBe(true);
  }
});
