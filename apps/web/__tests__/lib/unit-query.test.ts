import { describe, expect, it } from "vitest";
import { parseUnitQuery } from "@/lib/tools/unit-query";
import { unitGroups } from "@/lib/tools/units";
import { searchTools } from "@/lib/tool-search";
import { englishSearchFallback } from "@/lib/search-fallback";

describe("conversion search", () => {
  it.each([
    ["512 MiB to GB", "data-size", "512", "MiB", "GB"],
    ["1.5 gib in mb", "data-size", "1.5", "GiB", "MB"],
    ["256 Mb to MB", "data-size", "256", "Mbit", "MB"],
    ["8b -> B", "data-size", "8", "bit", "B"],
    ["32°F in °C", "temperature", "32", "F", "C"],
    ["-40 celsius -> f", "temperature", "-40", "C", "F"],
    ["convert .7e-3 metres to cm", "length", ".7e-3", "m", "cm"],
    ["5ft in cm", "length", "5", "ft", "cm"],
    ["2 in to mm", "length", "2", "in", "mm"],
    ["nmi to nm", "length", "", "nmi", "nm"],
    ["ms to ns", "time-unit", "", "ms", "ns"],
    ["1e6 μs to s", "time-unit", "1e6", "us", "s"],
    ["24 m/s → km/h", "speed", "24", "ms", "kmh"],
    ["75 kW to hp", "power", "75", "kW", "hp"],
    ["2 gal to litres", "volume", "2", "gal", "L"],
    ["3.5 lbs to kilograms", "weight", "3.5", "lb", "kg"],
    ["1 megabyte in kibibytes", "data-size", "1", "MB", "KiB"],
    ["1 gallon to ml", "volume", "1", "gal", "mL"],
    ["17 sq ft to m2", "area", "17", "sqft", "sqm"],
    ["12 square inches to square centimetres", "area", "12", "sqin", "sqcm"],
    ["1 m^3 in L", "volume", "1", "m3", "L"],
    ["1 degrees Celsius to K", "temperature", "1", "C", "K"],
    ["6 L/100km to mpg", "fuel-economy", "6", "L100km", "mpg"],
    ["512 kb to B", "data-size", "512", "kbit", "B"],
    ["1 MHz to kHz", "frequency", "1", "MHz", "kHz"],
    ["12 MPa to bar", "pressure", "12", "MPa", "bar"],
  ])(
    "recognizes %s and keeps the number as text",
    (term, name, input, from, to) => {
      const query = parseUnitQuery(term);
      expect(query).toMatchObject({
        destination: "math/" + name + "-converter",
        input,
        options: { from, to },
      });
      const items = searchTools(englishSearchFallback.tools, term);
      expect(items).toHaveLength(1);
      expect(items[0]!.tool.id).toBe(query!.destination);
      expect(items[0]!.conversion).toEqual(query);
      expect(
        searchTools(englishSearchFallback.tools, term, { category: "text" })
      ).toHaveLength(0);
    }
  );
  it("round-trips every displayed pair of names and symbols", () => {
    for (const [destination, { units }] of Object.entries(unitGroups)) {
      if (destination === "math/currency-converter") continue;
      for (const [from, [fromName, a = from]] of Object.entries(units)) {
        for (const [to, [toName, b = to]] of Object.entries(units)) {
          if (from === to) continue;
          for (const term of [a + " to " + b, fromName + " to " + toName]) {
            expect(parseUnitQuery(term), term).toMatchObject({
              destination,
              options: { from, to },
            });
          }
        }
      }
    }
  });
  it.each([
    "XML to JSON",
    "json in a file",
    "in to in",
    "tesla to miles",
    "seconds to feet",
    "30ms to km/h",
    "50 mHz to Hz",
    "10 mW to W",
    "1 mPa to psi",
    "2 Mib to GB",
    "1 Mg to g",
    "200 USD to EUR",
    "2,500 MB to GB",
    "URL from text",
    "42 C to K and F",
    "1".repeat(161) + "s to ms",
  ])("does not infer a pair from %s", (text) => {
    expect(parseUnitQuery(text)).toBeUndefined();
  });
});
