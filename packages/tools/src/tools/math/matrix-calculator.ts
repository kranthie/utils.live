import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { decimalList, displayDecimal, Quantity } from "./decimal-input";
import type { Decimal } from "decimal.js";

const inputSchema = z.object({
  input: z
    .string()
    .describe(
      "Matrix or matrices. Format: rows separated by semicolons, values by commas. For two matrices, separate with '|'. E.g., '1,2;3,4 | 5,6;7,8'"
    ),
});

const optionsSchema = z.object({
  operation: z
    .enum(["add", "subtract", "multiply", "transpose", "determinant", "scalar"])
    .default("transpose")
    .describe("Matrix operation"),
  scalar: z
    .number()
    .default(1)
    .describe("Scalar value for scalar multiplication"),
});

const outputSchema = z.object({
  output: z.string().describe("Matrix operation result"),
});

type Matrix = Decimal[][];

// Products span twice the exponent and significant-digit ranges of an input.
// Accumulate before formatting to keep e.g. a dot product of 1e200, 1, -1e200.
const MatrixNumber = Quantity.clone({ precision: 1472 });

function parseMatrix(s: string): Matrix {
  const text = s.trim();
  if (!text) throw new Error("A matrix cannot be empty.");
  const rows = text
    .split(/[ \t]*;[ \t]*(?:\r?\n)?|\r?\n/)
    .map((row) => decimalList(row).map((value) => new MatrixNumber(value)));
  const cols = rows[0]!.length;
  if (rows.some((r) => r.length !== cols))
    throw new Error("All rows must have the same number of columns");
  return rows;
}

function formatMatrix(m: Matrix): string {
  return m.map((r) => r.map(displayDecimal).join("\t")).join("\n");
}

function transpose(m: Matrix): Matrix {
  const result: Matrix = [];
  const rows = m.length;
  const cols = m[0]!.length;
  for (let j = 0; j < cols; j++) {
    const row: Decimal[] = [];
    for (let i = 0; i < rows; i++) {
      row.push(m[i]![j]!);
    }
    result.push(row);
  }
  return result;
}

function determinant(m: Matrix): Decimal {
  const n = m.length;
  if (m.some((row) => row.length !== n))
    throw new Error("Determinant requires a square matrix");
  if (n > 64) throw new Error("Use up to 64 rows for a determinant.");
  // Eliminate one column per pass instead of recursively expanding minors.
  // Division by the previous pivot keeps small integer matrices exact.
  let previous = new MatrixNumber(1);
  let sign = 1;
  for (let col = 0; col < n - 1; col++) {
    let pivotRow = col;
    while (pivotRow < n && m[pivotRow]![col]!.isZero()) pivotRow++;
    if (pivotRow === n) return new MatrixNumber(0);
    if (pivotRow !== col) {
      [m[col], m[pivotRow]] = [m[pivotRow]!, m[col]!];
      sign = -sign;
    }
    const top = m[col]!;
    const pivot = top[col]!;
    for (let i = col + 1; i < n; i++) {
      const row = m[i]!;
      for (let j = col + 1; j < n; j++) {
        row[j] = row[j]!.times(pivot)
          .minus(row[col]!.times(top[j]!))
          .div(previous);
      }
    }
    previous = pivot;
  }
  return m[n - 1]![n - 1]!.times(sign);
}

export const matrixCalculator = defineTool({
  meta: {
    id: "math/matrix-calculator",
    name: "Matrix Calculator",
    description:
      "Free online Matrix Calculator — perform matrix operations instantly in your browser. No data is stored. Supports addition, subtraction, multiplication, transpose, determinant, and scalar multiplication.",
    category: "math",
    subgroup: "Math Operations",
    tier: ToolTier.CLIENT,
    keywords: [
      "matrix",
      "linear",
      "algebra",
      "transpose",
      "determinant",
      "multiply",
    ],
    examples: [
      {
        title: "Transpose a 2x3 Matrix",
        description: "Transpose a 2x3 matrix (rows become columns)",
        input: "1,2,3;4,5,6",
        output: "1\t4\n2\t5\n3\t6",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute: (input, options) => {
    const op = options?.operation ?? "transpose";
    const parts = input.input.split("|");
    const single =
      op === "transpose" || op === "determinant" || op === "scalar";
    if (parts.length !== (single ? 1 : 2))
      throw new Error(
        single
          ? "Provide exactly one matrix."
          : "Provide exactly two matrices separated by |."
      );

    if (op === "transpose") {
      const m = parseMatrix(parts[0] ?? "");
      return { output: formatMatrix(transpose(m)) };
    }

    if (op === "determinant") {
      const m = parseMatrix(parts[0] ?? "");
      return { output: displayDecimal(determinant(m)) };
    }

    if (op === "scalar") {
      const m = parseMatrix(parts[0] ?? "");
      const s = options?.scalar ?? 1;
      return { output: formatMatrix(m.map((r) => r.map((v) => v.times(s)))) };
    }

    const a = parseMatrix(parts[0] ?? "");
    const b = parseMatrix(parts[1] ?? "");

    if (op === "add" || op === "subtract") {
      if (a.length !== b.length || a[0]!.length !== b[0]!.length) {
        throw new Error(
          "Matrices must have the same dimensions for addition/subtraction"
        );
      }
      const result = a.map((r, i) =>
        r.map((v, j) => (op === "add" ? v.plus(b[i]![j]!) : v.minus(b[i]![j]!)))
      );
      return { output: formatMatrix(result) };
    }

    if (op === "multiply") {
      if (a[0]!.length !== b.length) {
        throw new Error(
          "Number of columns in first matrix must equal number of rows in second"
        );
      }
      if (a.length * a[0]!.length * b[0]!.length > 1_000_000)
        throw new Error(
          "Use smaller matrices. This product exceeds 1,000,000 multiplications."
        );
      const result: Matrix = [];
      for (let i = 0; i < a.length; i++) {
        const row: Decimal[] = [];
        for (let j = 0; j < b[0]!.length; j++) {
          let sum = new MatrixNumber(0);
          for (let k = 0; k < a[0]!.length; k++) {
            sum = sum.plus(a[i]![k]!.times(b[k]![j]!));
          }
          row.push(sum);
        }
        result.push(row);
      }
      return { output: formatMatrix(result) };
    }

    throw new Error(`Unknown operation: ${op as string}`);
  },
});
