/** CSS fragments used as a single value in a local, script-free example. */
export function cssValue(value: string, property: string): string {
  const text = value.trim();
  if (
    !text ||
    text.length > 4096 ||
    /[;{}<>:"'\\@!]|\/\*|\b(?:url|image|image-set|element|paint|expression)\s*\(/i.test(
      text
    )
  ) {
    throw new Error(
      "Enter a single " + property + " value without external resources."
    );
  }
  if (
    typeof CSS !== "undefined" &&
    CSS.supports &&
    !CSS.supports(property, text)
  ) {
    throw new Error(
      "Check the " + property + " value. This browser could not parse it."
    );
  }
  return text;
}

export interface ColorStop {
  color: string;
  position: string;
}

/** Commas and spaces inside rgb(), color-mix(), calc() and var() are data. */
export function gradientStops(source: string): ColorStop[] {
  const result: ColorStop[] = [];
  let start = 0;
  let boundary = -1;
  let depth = 0;
  for (let i = 0; i <= source.length; i++) {
    const ch = source[i];
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth < 0 || depth > 20)
      throw new Error("Check the color stop parentheses.");
    if (depth) continue;
    if (ch === "," || ch === undefined) {
      const color = source.slice(start, boundary < 0 ? i : boundary).trim();
      const position = boundary < 0 ? "" : source.slice(boundary, i).trim();
      if (!color) throw new Error("Each stop needs a color.");
      result.push({ color, position });
      start = i + 1;
      boundary = -1;
    } else if (/\s/.test(ch)) {
      if (start === i) start++;
      else if (boundary < 0) boundary = i;
    }
  }
  if (depth) throw new Error("Check the color stop parentheses.");
  return result;
}

export function defaultDirection(type: string): string {
  if (type === "radial") return "circle at center";
  if (type === "conic") return "from 0deg";
  return "to right";
}

export function gradientDirection(type: string, direction: string): string {
  const value = direction.trim();
  if (!value || (type !== "linear" && value === "to right"))
    return defaultDirection(type);
  if (type === "conic" && !/^(?:from|at|in)\s/i.test(value))
    return "from " + value;
  return value;
}
