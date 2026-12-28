import { isRecord, type SchemaField, type Values } from "./form-schema";

type Group = {
  units: Record<string, [name: string, symbol?: string]>;
  pairs: [string, string][];
};

// Presentation order and copy only. Read allowed choices and defaults
// from each tool's schema. The engine owns all conversion factors.
export const unitGroups: Record<string, Group> = {
  "math/length-converter": {
    units: {
      nm: ["Nanometers"],
      um: ["Micrometers", "µm"],
      mm: ["Millimeters"],
      cm: ["Centimeters"],
      m: ["Meters"],
      km: ["Kilometers"],
      in: ["Inches"],
      ft: ["Feet"],
      yd: ["Yards"],
      mi: ["Miles"],
      nmi: ["Nautical miles"],
    },
    pairs: [
      ["ft", "m"],
      ["in", "cm"],
      ["mi", "km"],
    ],
  },
  "math/weight-converter": {
    units: {
      ug: ["Micrograms", "µg"],
      mg: ["Milligrams"],
      g: ["Grams"],
      kg: ["Kilograms"],
      t: ["Metric tons"],
      oz: ["Ounces"],
      lb: ["Pounds"],
      st: ["Stones"],
      ton: ["US short tons"],
    },
    pairs: [
      ["kg", "lb"],
      ["oz", "g"],
      ["t", "ton"],
    ],
  },
  "math/temperature-converter": {
    units: { C: ["Celsius", "°C"], F: ["Fahrenheit", "°F"], K: ["Kelvin"] },
    pairs: [
      ["C", "F"],
      ["F", "C"],
      ["K", "C"],
    ],
  },
  "math/volume-converter": {
    units: {
      mL: ["Milliliters"],
      L: ["Liters"],
      cm3: ["Cubic centimeters", "cm³"],
      m3: ["Cubic meters", "m³"],
      tsp: ["US teaspoons"],
      tbsp: ["US tablespoons"],
      floz: ["US fluid ounces", "fl oz"],
      cup: ["US cups"],
      pt: ["US pints"],
      qt: ["US quarts"],
      gal: ["US gallons"],
      galUK: ["Imperial gallons", "Imp gal"],
    },
    pairs: [
      ["L", "gal"],
      ["cup", "mL"],
      ["galUK", "L"],
    ],
  },
  "math/area-converter": {
    units: {
      sqcm: ["Square centimeters", "cm²"],
      sqm: ["Square meters", "m²"],
      sqkm: ["Square kilometers", "km²"],
      ha: ["Hectares"],
      sqin: ["Square inches", "in²"],
      sqft: ["Square feet", "ft²"],
      sqyd: ["Square yards", "yd²"],
      sqmi: ["Square miles", "mi²"],
      acre: ["Acres"],
    },
    pairs: [
      ["sqft", "sqm"],
      ["acre", "ha"],
      ["sqmi", "sqkm"],
    ],
  },
  "math/speed-converter": {
    units: {
      kmh: ["Kilometers per hour", "km/h"],
      mph: ["Miles per hour"],
      ms: ["Meters per second", "m/s"],
      fts: ["Feet per second", "ft/s"],
      kn: ["Knots"],
      mach: ["Speed of sound", "Mach"],
    },
    pairs: [
      ["mph", "kmh"],
      ["kn", "mph"],
      ["ms", "kmh"],
    ],
  },
  "math/time-unit-converter": {
    units: {
      ns: ["Nanoseconds"],
      us: ["Microseconds", "µs"],
      ms: ["Milliseconds"],
      s: ["Seconds"],
      min: ["Minutes"],
      h: ["Hours"],
      d: ["Days"],
      wk: ["Weeks"],
      mo: ["Months (30 days)"],
      yr: ["Years (365 days)"],
    },
    pairs: [
      ["ms", "s"],
      ["ns", "ms"],
      ["s", "h"],
    ],
  },
  "math/data-size-converter": {
    units: {
      bit: ["Bits"],
      kbit: ["Kilobits"],
      Mbit: ["Megabits"],
      Gbit: ["Gigabits"],
      Tbit: ["Terabits"],
      B: ["Bytes"],
      KB: ["Kilobytes"],
      MB: ["Megabytes"],
      GB: ["Gigabytes"],
      TB: ["Terabytes"],
      PB: ["Petabytes"],
      EB: ["Exabytes"],
      KiB: ["Kibibytes"],
      MiB: ["Mebibytes"],
      GiB: ["Gibibytes"],
      TiB: ["Tebibytes"],
      PiB: ["Pebibytes"],
      EiB: ["Exbibytes"],
    },
    pairs: [
      ["GiB", "MiB"],
      ["GB", "GiB"],
      ["Mbit", "MB"],
    ],
  },
  "math/pressure-converter": {
    units: {
      Pa: ["Pascals"],
      kPa: ["Kilopascals"],
      MPa: ["Megapascals"],
      bar: ["Bars"],
      atm: ["Standard atmospheres"],
      psi: ["Pounds per square inch"],
      torr: ["Torr", "Torr"],
      mmHg: ["Millimeters of mercury"],
    },
    pairs: [
      ["psi", "bar"],
      ["bar", "kPa"],
      ["atm", "Pa"],
    ],
  },
  "math/energy-converter": {
    units: {
      J: ["Joules"],
      kJ: ["Kilojoules"],
      cal: ["Thermochemical calories"],
      kcal: ["Kilocalories"],
      Wh: ["Watt-hours"],
      kWh: ["Kilowatt-hours"],
      BTU: ["British thermal units (IT)"],
      eV: ["Electronvolts"],
    },
    pairs: [
      ["kWh", "J"],
      ["kcal", "kJ"],
      ["Wh", "BTU"],
    ],
  },
  "math/power-converter": {
    units: {
      W: ["Watts"],
      kW: ["Kilowatts"],
      MW: ["Megawatts"],
      hp: ["Mechanical horsepower"],
      PS: ["Metric horsepower"],
      BTUh: ["BTU (IT) per hour", "BTU/h"],
      ftlbs: ["Foot-pounds per second", "ft⋅lbf/s"],
    },
    pairs: [
      ["kW", "hp"],
      ["W", "BTUh"],
      ["PS", "kW"],
    ],
  },
  "math/frequency-converter": {
    units: {
      Hz: ["Hertz"],
      kHz: ["Kilohertz"],
      MHz: ["Megahertz"],
      GHz: ["Gigahertz"],
      THz: ["Terahertz"],
      rpm: ["Revolutions per minute"],
    },
    pairs: [
      ["Hz", "kHz"],
      ["MHz", "GHz"],
      ["rpm", "Hz"],
    ],
  },
  "math/angle-converter": {
    units: {
      deg: ["Degrees", "°"],
      rad: ["Radians"],
      grad: ["Gradians"],
      turn: ["Turns"],
      arcmin: ["Arcminutes", "′"],
      arcsec: ["Arcseconds", "″"],
    },
    pairs: [
      ["deg", "rad"],
      ["rad", "deg"],
      ["turn", "deg"],
    ],
  },
  "math/force-converter": {
    units: {
      N: ["Newtons"],
      kN: ["Kilonewtons"],
      lbf: ["Pound-force"],
      dyn: ["Dynes"],
      kgf: ["Kilogram-force"],
      ozf: ["Ounce-force"],
    },
    pairs: [
      ["lbf", "N"],
      ["kgf", "N"],
      ["kN", "lbf"],
    ],
  },
  "math/fuel-economy-converter": {
    units: {
      mpg: ["Miles per US gallon", "US mpg"],
      mpgUK: ["Miles per Imperial gallon", "Imp mpg"],
      L100km: ["Liters per 100 kilometers", "L/100 km"],
      kmL: ["Kilometers per liter", "km/L"],
    },
    pairs: [
      ["mpg", "L100km"],
      ["L100km", "kmL"],
      ["mpgUK", "mpg"],
    ],
  },
  "math/currency-converter": {
    units: {
      USD: ["US dollar"],
      EUR: ["Euro"],
      GBP: ["British pound"],
      JPY: ["Japanese yen"],
      CAD: ["Canadian dollar"],
      AUD: ["Australian dollar"],
      CHF: ["Swiss franc"],
      CNY: ["Chinese yuan"],
      INR: ["Indian rupee"],
      BRL: ["Brazilian real"],
    },
    pairs: [
      ["USD", "EUR"],
      ["GBP", "USD"],
      ["EUR", "JPY"],
    ],
  },
};

type Choice = { value: string; label: string; symbol: string; name: string };
interface Selection {
  choices: Choice[];
  from: Choice;
  to: Choice;
  pairs: readonly (readonly [Choice, Choice])[];
}

export function getUnits(
  id: string,
  schema: SchemaField,
  options: Values
): Selection | undefined {
  const group = unitGroups[id];
  const fields = schema.properties;
  if (!fields?.from || !fields.to || !group) return;
  const allowed = fields.from.enum?.filter((value) =>
    fields.to?.enum?.includes(value)
  );
  const choices = Object.entries(group.units).flatMap(
    ([value, [name, symbol = value]]) =>
      allowed?.includes(value)
        ? [
            {
              value,
              name,
              symbol,
              label: symbol === name ? name : symbol + " · " + name,
            },
          ]
        : []
  );
  const find = (unit: unknown): Choice | undefined =>
    choices.find((choice) => choice.value === unit);
  const from = find(options.from) ?? find(fields.from.default);
  const to = find(options.to) ?? find(fields.to.default);
  if (!from || !to) return;
  return {
    choices,
    from,
    to,
    pairs: group.pairs.flatMap(([left, right]) => {
      const a = find(left);
      const b = find(right);
      return a && b ? [[a, b] as const] : [];
    }),
  };
}

export interface Converted {
  output: string;
  conversions: Record<string, string>;
  rounded: string[];
}

export function isConversion(value: unknown): value is Converted {
  return (
    isRecord(value) &&
    typeof value.output === "string" &&
    isRecord(value.conversions) &&
    Object.values(value.conversions).every((n) => typeof n === "string") &&
    Array.isArray(value.rounded) &&
    value.rounded.every((n) => typeof n === "string")
  );
}
