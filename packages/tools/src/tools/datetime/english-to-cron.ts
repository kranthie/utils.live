import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Natural language schedule description"),
});

const outputSchema = z.object({
  output: z.string().describe("Cron expression"),
  confidence: z.string().describe("Confidence level of the conversion"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const PATTERNS: Array<{
  regex: RegExp;
  cron: string;
}> = [
  { regex: /^every\s+minute$/i, cron: "* * * * *" },
  { regex: /^every\s+hour$/i, cron: "0 * * * *" },
  { regex: /^every\s+day\s+at\s+midnight$/i, cron: "0 0 * * *" },
  { regex: /^every\s+day\s+at\s+noon$/i, cron: "0 12 * * *" },
  { regex: /^every\s+monday$/i, cron: "0 9 * * 1" },
  { regex: /^every\s+tuesday$/i, cron: "0 9 * * 2" },
  { regex: /^every\s+wednesday$/i, cron: "0 9 * * 3" },
  { regex: /^every\s+thursday$/i, cron: "0 9 * * 4" },
  { regex: /^every\s+friday$/i, cron: "0 9 * * 5" },
  { regex: /^every\s+saturday$/i, cron: "0 9 * * 6" },
  { regex: /^every\s+sunday$/i, cron: "0 9 * * 0" },
  { regex: /^every\s+weekday$/i, cron: "0 9 * * 1-5" },
  { regex: /^every\s+weekend$/i, cron: "0 9 * * 0,6" },
  { regex: /^(first|1st)\s+of\s+every\s+month$/i, cron: "0 0 1 * *" },
  { regex: /^every\s+month$/i, cron: "0 0 1 * *" },
  { regex: /^every\s+week$/i, cron: "0 0 * * 0" },
  { regex: /^every\s+year$/i, cron: "0 0 1 1 *" },
  { regex: /^twice\s+a\s+day$/i, cron: "0 0,12 * * *" },
  { regex: /^once\s+a\s+week$/i, cron: "0 0 * * 0" },
  { regex: /^once\s+a\s+month$/i, cron: "0 0 1 * *" },
];

function execute(input: Input): Output {
  const str = input.input.trim();
  if (!str) throw new Error("Input cannot be empty");

  const interval = /^every\s+(\d+)\s+(minute|hour)s?$/i.exec(str);
  if (interval) {
    const step = Number(interval[1]);
    const minutes = interval[2]!.toLowerCase() === "minute";
    const period = minutes ? 60 : 24;
    if (step < 1 || period % step !== 0)
      return {
        output: minutes
          ? "Choose a positive interval that divides 60. Cron minute steps restart each hour."
          : "Choose a positive interval that divides 24. Cron hour steps restart each day.",
        confidence: "none",
      };
    const field = step === period ? "0" : "*/" + step;
    return {
      output: minutes ? field + " * * * *" : "0 " + field + " * * *",
      confidence: "high",
    };
  }

  const clock =
    /^every\s+(day|weekday|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(
      str
    );
  if (clock) {
    const day = clock[1]!.toLowerCase();
    const hour = Number(clock[2]);
    const minute = Number(clock[3] ?? 0);
    const period = clock[4]?.toLowerCase();
    if (minute > 59 || (period ? hour < 1 || hour > 12 : hour > 23))
      return {
        output: "Use a valid time such as 09:30 or 3:15 pm.",
        confidence: "none",
      };
    const hour24 = period ? (hour % 12) + (period === "pm" ? 12 : 0) : hour;
    const days: Record<string, string> = {
      day: "*",
      weekday: "1-5",
      weekend: "0,6",
      sunday: "0",
      monday: "1",
      tuesday: "2",
      wednesday: "3",
      thursday: "4",
      friday: "5",
      saturday: "6",
    };
    return {
      output: [minute, hour24, "*", "*", days[day]].join(" "),
      confidence: "high",
    };
  }

  for (const pattern of PATTERNS) {
    if (pattern.regex.test(str))
      return { output: pattern.cron, confidence: "high" };
  }

  return {
    output:
      "Unable to convert. Try simpler phrases like:\n  'every 5 minutes'\n  'every day at 9am'\n  'every monday'\n  'every weekday'\n  'first of every month'",
    confidence: "none",
  };
}

export const englishToCron = defineTool({
  meta: {
    id: "datetime/english-to-cron",
    name: "English to Cron",
    description:
      "Free online English to cron converter — turn natural language schedule descriptions into cron expressions instantly in your browser. No data is stored. Supports phrases like 'every weekday' and 'every day at 9am'.",
    category: "datetime",
    subgroup: "Cron & Scheduling",
    tier: ToolTier.CLIENT,
    keywords: ["cron", "english", "natural", "language", "convert"],
    examples: [
      {
        title: "Every Weekday",
        description: "Convert a natural language schedule to a cron expression",
        input: "every weekday",
        output: "0 9 * * 1-5",
      },
      {
        title: "Daily at Specific Time",
        description: "Convert a specific daily schedule to cron",
        input: "every day at 9:30",
        output: "30 9 * * *",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
