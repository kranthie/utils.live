import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input1: z.string().describe("First duration (HH:MM:SS or seconds)"),
  input2: z.string().describe("Second duration (HH:MM:SS or seconds)"),
});

const optionsSchema = z.object({
  operation: z.enum(["add", "subtract"]).default("add").describe("Operation"),
});

const outputSchema = z.object({
  output: z.string().describe("Result duration"),
  original: z.string().describe("First duration"),
  modified: z.string().describe("Second duration"),
  exactSeconds: z.string().describe("Exact total seconds"),
  resultSeconds: z.number().describe("Result in total seconds"),
  resultFormatted: z.string().describe("Result as HH:MM:SS"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

const scale = 1_000_000_000n;

function parseDuration(str: string): bigint {
  const trimmed = str.trim();
  const fail = (): never => {
    throw new Error(
      "Use HH:MM:SS, MM:SS or seconds with up to nine decimal places."
    );
  };
  if (!trimmed || trimmed.length > 48) return fail();
  const parts = trimmed.replace(/^[+-]/, "").split(":");
  const seconds = parts.pop()!;
  if (
    parts.length > 2 ||
    parts.some((n) => !/^\d+$/.test(n)) ||
    !/^(?:\d+(?:\.\d{0,9})?|\.\d{1,9})$/.test(seconds)
  )
    return fail();
  const [whole, fraction = ""] = seconds.split(".");
  const s = BigInt(whole || "0");
  const m = BigInt(parts.at(-1) ?? "0");
  const h = BigInt(parts.length === 2 ? parts[0]! : "0");
  if ((parts.length && s >= 60n) || (parts.length === 2 && m >= 60n))
    return fail();
  const magnitude =
    (h * 3600n + m * 60n + s) * scale + BigInt(fraction.padEnd(9, "0"));
  return trimmed.startsWith("-") ? -magnitude : magnitude;
}

function formatDuration(total: bigint, asSeconds = false): string {
  const abs = total < 0n ? -total : total;
  const prefix = total < 0n ? "-" : "";
  const fraction = (abs % scale).toString().padStart(9, "0").replace(/0+$/, "");
  const suffix = fraction ? "." + fraction : "";
  const seconds = abs / scale;
  if (asSeconds) return prefix + seconds.toString() + suffix;
  const clock = [seconds / 3600n, (seconds / 60n) % 60n, seconds % 60n]
    .map((n) => n.toString().padStart(2, "0"))
    .join(":");
  return prefix + clock + suffix;
}

function execute(input: Input, options?: Options): Output {
  const a = parseDuration(input.input1);
  const b = parseDuration(input.input2);
  const op = options?.operation ?? "add";
  const result = op === "add" ? a + b : a - b;
  const seconds = formatDuration(result, true);

  const lines: string[] = [];
  lines.push(
    `${formatDuration(a)} ${op === "add" ? "+" : "-"} ${formatDuration(b)} = ${formatDuration(result)}`
  );
  lines.push("");
  lines.push(`Result: ${formatDuration(result)}`);
  lines.push(`Total seconds: ${seconds}`);

  return {
    output: lines.join("\n"),
    original: formatDuration(a),
    modified: formatDuration(b),
    resultSeconds: Number(seconds),
    exactSeconds: seconds,
    resultFormatted: formatDuration(result),
  };
}

export const durationCalculator = defineTool({
  meta: {
    id: "datetime/duration-calculator",
    name: "Duration Calculator",
    description:
      "Free online duration calculator — add and subtract time durations in HH:MM:SS format instantly in your browser. No data is stored. Shows result in formatted time and total seconds.",
    category: "datetime",
    subgroup: "Time Tools",
    tier: ToolTier.CLIENT,
    keywords: ["duration", "time", "add", "subtract", "hours", "minutes"],
    examples: [
      {
        title: "Add Two Durations",
        description: "Add a 2-hour meeting and a 45-minute session",
        input: { input1: "02:00:00", input2: "00:45:00" },
        output:
          "02:00:00 + 00:45:00 = 02:45:00\n\nResult: 02:45:00\nTotal seconds: 9900",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
