import type { DataGrid } from "@utils-live/tools/csv-preview";

export interface GridSort {
  column: number;
  descending: boolean;
}

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
const natural = new Intl.Collator(undefined, { numeric: true });

function stripTrailingZeros(part: string): string {
  let end = part.length;
  while (end && part[end - 1] === "0") end--;
  return part.slice(0, end);
}

// Plain decimals are compared by their digits, including fractional digits
// beyond Number's precision. Their original representation is never changed.
function compareNumbers(a: string, b: string): number {
  const negativeA = a.startsWith("-") && /[1-9]/.test(a);
  const negativeB = b.startsWith("-") && /[1-9]/.test(b);
  if (negativeA !== negativeB) return negativeA ? -1 : 1;
  const [wholeA = "", partA = ""] = a.replace(/^[+-]?0*/, "").split(".");
  const [wholeB = "", partB = ""] = b.replace(/^[+-]?0*/, "").split(".");
  const x = wholeA + "." + stripTrailingZeros(partA);
  const y = wholeB + "." + stripTrailingZeros(partB);
  const order = wholeA.length - wholeB.length || (x === y ? 0 : x < y ? -1 : 1);
  return negativeA ? -order : order;
}

export function displayRows(
  grid: DataGrid,
  query: string,
  sort?: GridSort
): number[] {
  const q = query.toLowerCase();
  const rows = grid.rows.flatMap((row, i) =>
    !q || row.some((value) => value.toLowerCase().includes(q)) ? [i] : []
  );
  if (!sort) return rows;
  const value = (index: number): string =>
    grid.rows[index]?.[sort.column]?.trim() ?? "";
  const numeric = grid.rows.every(
    (_, index) => !value(index) || decimal.test(value(index))
  );
  const compare = numeric
    ? compareNumbers
    : (a: string, b: string) => natural.compare(a, b);
  return rows.sort((i, j) => {
    const a = value(i);
    const b = value(j);
    if (!a || !b) return Number(!a) - Number(!b);
    return sort.descending ? compare(b, a) : compare(a, b);
  });
}
