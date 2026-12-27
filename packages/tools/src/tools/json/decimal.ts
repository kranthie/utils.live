// Represent a nonzero decimal as signed significant digits × 10^scale. Keep
// the exponent separate so even 1e9999999999999999 needs no expanded zeros.
function normalize(token: string): { digits: string; scale: bigint } {
  const [mantissa = "", exponent = "0"] = token.split(/[eE]/);
  const negative = mantissa.startsWith("-");
  const point = mantissa.indexOf(".");
  const fraction = point < 0 ? 0 : mantissa.length - point - 1;
  const digits = mantissa.replace(".", "");
  let start = negative ? 1 : 0;
  while (digits[start] === "0") start++;
  if (start === digits.length) return { digits: "0", scale: 0n };

  let end = digits.length;
  while (digits[end - 1] === "0") end--;
  return {
    digits: (negative ? "-" : "") + digits.slice(start, end),
    scale: BigInt(exponent) + BigInt(digits.length - end - fraction),
  };
}

/** Compare two validated JSON number tokens without rounding either one. */
export function sameDecimal(left: string, right: string): boolean {
  if (left === right) return true;
  const a = normalize(left);
  const b = normalize(right);
  return a.digits === b.digits && a.scale === b.scale;
}
