import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { decimalList, displayDecimal, sumDecimals } from "./decimal-input";

const inputSchema = z.object({
  input: z.string().describe("Numbers separated by commas or spaces"),
});

const outputSchema = z.object({
  output: z.string().describe("Statistical summary"),
});

export const statisticsCalculator = defineTool({
  meta: {
    id: "math/statistics-calculator",
    name: "Statistics Calculator",
    description:
      "Free online Statistics Calculator — calculate mean, median, mode, min, max, and sum instantly in your browser. No data is stored. Get a complete statistical summary including count, range, and frequency analysis.",
    category: "math",
    subgroup: "Math Operations",
    tier: ToolTier.CLIENT,
    keywords: ["statistics", "mean", "median", "mode", "average", "sum"],
    examples: [
      {
        title: "Dataset Summary",
        description: "Calculate statistics for a dataset of sales figures",
        input: "120, 150, 130, 150, 180, 110, 145",
        output:
          "Count: 7\nSum: 985\nMean: 140.71428571428572\nMedian: 145\nMode: 150\nMin: 110\nMax: 180\nRange: 70",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute: (input) => {
    const nums = decimalList(input.input);
    const sorted = [...nums].sort((a, b) => a.comparedTo(b));
    const sum = sumDecimals(nums);
    const mean = sum.div(nums.length);
    const mid = Math.floor(sorted.length / 2);
    const median =
      nums.length % 2
        ? sorted[mid]!
        : sumDecimals([sorted[mid - 1]!, sorted[mid]!]).div(2);

    const freq = new Map<string, number>();
    let maxFreq = 0;
    for (const value of sorted) {
      const key = value.toString();
      const count = (freq.get(key) ?? 0) + 1;
      freq.set(key, count);
      maxFreq = Math.max(maxFreq, count);
    }
    const modes = Array.from(freq)
      .filter(([, count]) => count === maxFreq && count > 1)
      .map(([v]) => v);
    const range = sorted.at(-1)!.minus(sorted[0]!);

    const lines = [
      `Count: ${nums.length}`,
      `Sum: ${sum.toString()}`,
      `Mean: ${displayDecimal(mean)}`,
      `Median: ${median.toString()}`,
      `Mode: ${modes.length > 0 ? modes.join(", ") : "No mode (all values unique)"}`,
      `Min: ${sorted[0]!.toString()}`,
      `Max: ${sorted.at(-1)!.toString()}`,
      `Range: ${range.toString()}`,
    ];
    return { output: lines.join("\n") };
  },
});
