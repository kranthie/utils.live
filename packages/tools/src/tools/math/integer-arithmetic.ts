// Shared whole-number arithmetic for fractions, ratios and integer lists.
export function absolute(n: bigint): bigint {
  return n < 0n ? -n : n;
}
export function gcd(a: bigint, b: bigint): bigint {
  a = absolute(a);
  b = absolute(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
