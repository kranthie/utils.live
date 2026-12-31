import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { cronErrors, describeDays, describeField } from "./cron-fields";

const inputSchema = z.object({
  input: z.string().describe("Cron expression to translate"),
});

const outputSchema = z.object({
  output: z.string().describe("English description"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const DOW_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const MONTH_NAMES = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function execute(input: Input): Output {
  const fields = input.input.trim().split(/\s+/);
  const errors = cronErrors(fields, false);
  if (errors.length) throw new Error(errors.join(" "));
  const expr = fields.join(" ");

  const [minute, hour, dom, month, dow] = fields;

  // Common patterns
  if (expr === "* * * * *") return { output: "Every minute" };
  if (expr === "0 * * * *")
    return { output: "Every hour, at the start of the hour" };
  if (expr === "0 0 * * *") return { output: "Every day at midnight" };
  if (expr === "0 12 * * *") return { output: "Every day at noon" };
  if (/^\*\/(\d+) \* \* \* \*$/.test(expr)) {
    const m = expr.match(/^\*\/(\d+)/);
    if (60 % Number(m![1]) === 0) return { output: `Every ${m![1]} minutes` };
  }
  if (/^0 \*\/(\d+) \* \* \*$/.test(expr)) {
    const m = expr.match(/\*\/(\d+)/);
    if (24 % Number(m![1]) === 0) return { output: `Every ${m![1]} hours` };
  }

  const parts: string[] = [];
  if (/^\d+$/.test(minute!) && /^\d+$/.test(hour!)) {
    parts.push(
      "At " +
        String(Number(hour)).padStart(2, "0") +
        ":" +
        String(Number(minute)).padStart(2, "0")
    );
  } else {
    const minutes = describeField(minute!, "minute");
    parts.push(minutes.charAt(0).toUpperCase() + minutes.slice(1));
    if (hour !== "*") parts.push(describeField(hour!, "hour"));
    if (minute!.includes("/")) parts.push("minute steps restart each hour");
    if (hour!.includes("/")) parts.push("hour steps restart each day");
  }
  const days = describeDays(dom!, dow!, DOW_NAMES);
  if (days) parts.push(days);
  if (month !== "*") parts.push(describeField(month!, "month", MONTH_NAMES));
  return { output: parts.join(", ") };
}

export const cronToEnglish = defineTool({
  meta: {
    id: "datetime/cron-to-english",
    name: "Cron to English",
    description:
      "Free online cron to English converter — translate cron expressions to plain English instantly in your browser. No data is stored. Supports common patterns and complex schedules.",
    category: "datetime",
    subgroup: "Cron & Scheduling",
    tier: ToolTier.CLIENT,
    keywords: ["cron", "english", "human", "readable", "translate"],
    examples: [
      {
        title: "Every 5 Minutes",
        description: "Translate a cron expression that runs every 5 minutes",
        input: "*/5 * * * *",
        output: "Every 5 minutes",
      },
      {
        title: "Daily at Noon",
        description: "Translate a cron expression that runs daily at noon",
        input: "0 12 * * *",
        output: "Every day at noon",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
