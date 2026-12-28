import { unitGroups } from "./units";
import type { UnitQuery } from "./unit-navigation";
export type { UnitQuery } from "./unit-navigation";

function normalize(text: string): string {
  return text
    .trim()
    .replaceAll("μ", "µ")
    .toLowerCase()
    .replace(/\b(milli|centi|kilo|micro|nano)?metres?\b/g, "$1meters")
    .replace(/\b(milli)?litres?\b/g, "$1liters")
    .replace(/\bsq\.?\s+(?=[a-z]{1,2}$)/, "sq")
    .replace(/^(cm|m|km|in|ft|mi|yd)\^?2$/, "$1²")
    .replace(/^(cm|m)\^?3$/, "$1³")
    .replace(/^l\/100\s*km$/, "l100km")
    .replace(/^degrees?\s+(?=celsius|fahrenheit)/, "")
    .replace(/^mins$/, "min")
    .replace(/^secs?$/, "s")
    .replace(/^lbs$/, "lb")
    .replace(/^hrs?$/, "h")
    .replace(/\s+/g, " ");
}

const bits = new Map([
  ["b", "bit"],
  ["Kb", "kbit"],
  ["kb", "kbit"],
  ["Mb", "Mbit"],
  ["Gb", "Gbit"],
  ["Tb", "Tbit"],
]);

type Unit = { id: string; symbol: string };

function singular(label: string): string {
  return label
    .replace(/feet$/, "foot")
    .replace(/inches$/, "inch")
    .replace(/([^u])s$/, "$1");
}

// Build aliases once when the search module loads. Use the same unit names
// and symbols as the workspace. A pair must resolve in a single family.
const groups = new Map<string, Map<string, Unit>>();
for (const [group, { units }] of Object.entries(unitGroups)) {
  if (group === "math/currency-converter") continue;
  const aliases = new Map<string, Unit>();
  for (const [id, [name, symbol = id]] of Object.entries(units)) {
    const label = normalize(name.replace(/\s*\(.+?\)$/, ""));
    const choice = { id, symbol };
    for (const alias of [name, label, singular(label), symbol, id]) {
      aliases.set(normalize(alias), choice);
    }
    // Unqualified cups, pints and gallons use the US definitions.
    if (group === "math/volume-converter" && label.startsWith("us ")) {
      aliases.set(label.slice(3), choice);
      aliases.set(singular(label.slice(3)), choice);
    }
  }
  // ms is the internal id of m/s, but means milliseconds in a query.
  if (group === "math/speed-converter") aliases.delete("ms");
  groups.set(group, aliases);
}

// Avoid inferring the wrong metric prefix when case changes the scale.
const unsupported = new Set([
  "mW",
  "mHz",
  "mPa",
  "Mg",
  "Mm",
  "Ms",
  "mB",
  "mwh",
  "mWh",
  "mJ",
  "Mib",
  "Gib",
  "Kib",
  "Tib",
  "Pib",
  "Eib",
]);

function keyFor(text: string): string {
  if (unsupported.has(text)) return "";
  return normalize(bits.get(text) ?? text);
}

export function parseUnitQuery(search: string): UnitQuery | undefined {
  if (search.length > 160) return;
  const phrase = search.trim().replace(/^convert\s+/i, "");
  const amount =
    phrase.match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i)?.[0] ?? "";
  const sides = phrase
    .slice(amount.length)
    .trim()
    .split(/\s+(?:to|in|into|as)\s+|\s*(?:->|→)\s*/i);
  if (sides.length !== 2 || !sides[0] || !sides[1]) return;
  const left = keyFor(sides[0]);
  const right = keyFor(sides[1]);
  for (const [destination, aliases] of groups) {
    const from = aliases.get(left);
    if (!from) continue;
    const to = aliases.get(right);
    if (to && from.id !== to.id)
      return {
        destination,
        input: amount,
        options: { from: from.id, to: to.id },
        label: (amount ? amount + " " : "") + from.symbol + " → " + to.symbol,
      };
  }
  return;
}
