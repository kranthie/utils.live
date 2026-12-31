import { z } from "zod";
import { excelSerialAt, fromExcelSerial } from "./excel-serial";
import { calendarNumberOrInstant, epochUnits } from "./epoch-instant";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Excel serial date number or date string"),
});

const optionsSchema = z.object({
  inputUnit: z
    .enum([...epochUnits, "excel-serial"])
    .default("auto")
    .describe(
      "Dates always work. Auto treats up to eight integer digits as Excel serials. Nine or more use Unix time by digit count. Choose seconds or milliseconds for a known UTC timestamp, especially near 1970."
    ),
});

const outputSchema = z.object({
  output: z.string().describe("Conversion result"),
  excelSerial: z.number().describe("Excel serial date"),
  iso: z.string().describe("ISO date string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function displayDate(date: Date): string {
  const iso = date.toISOString();
  return iso.endsWith("T00:00:00.000Z") ? iso.split("T")[0]! : iso;
}

function execute(
  input: Input,
  options?: z.infer<typeof optionsSchema>
): Output {
  const str = input.input.trim();
  if (!str) throw new Error("Input cannot be empty");

  const parsed = calendarNumberOrInstant(str, options?.inputUnit ?? "auto");
  if (typeof parsed === "number") {
    const num = parsed;
    if (num < 0 || num >= 2958466)
      throw new Error(
        "Use an Excel serial from 0 up to, but excluding, 2958466. Choose a Unix time unit for timestamps."
      );
    const date = fromExcelSerial(num);
    if (Math.floor(excelSerialAt(date.getTime())) !== Math.floor(num))
      throw new Error(
        "This serial rounds into a different calendar day. Use millisecond precision."
      );
    return {
      output: `Excel serial ${num} = ${displayDate(date)}`,
      excelSerial: num,
      iso: date.toISOString(),
    };
  }

  const { date } = parsed;
  const serial = excelSerialAt(date.getTime());
  return {
    output: `${displayDate(date)} = Excel serial ${serial}`,
    excelSerial: serial,
    iso: parsed.iso,
  };
}

export const excelDateConverter = defineTool({
  meta: {
    id: "datetime/excel-date-converter",
    name: "Excel Date Converter",
    description:
      "Free online Excel date converter — convert between Excel serial date numbers and calendar dates instantly in your browser. No data is stored. Handles the Excel leap year bug for accuracy.",
    category: "datetime",
    subgroup: "Date Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["excel", "serial", "date", "convert", "spreadsheet"],
    examples: [
      {
        title: "Excel Serial to Date",
        description: "Convert an Excel serial date number to a calendar date",
        input: "45658",
        output: "Excel serial 45658 = 2025-01-01",
      },
    ],
  },
  inputSchema,
  optionsSchema,
  outputSchema,
  execute,
});
