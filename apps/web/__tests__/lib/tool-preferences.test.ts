import { beforeEach, expect, it } from "vitest";
import { loadToolById } from "@utils-live/tools/runtime";
import {
  migrateLegacyPreferences,
  readPreferences,
  savePreferences,
} from "@/lib/tools/tool-preferences";

// The migration test exercises storage and schema filtering with the actual definitions.
await Promise.all([
  loadToolById("jwt/jwt-encoder"),
  loadToolById("network/curl-builder"),
]);

const secret = "synthetic-private-value";
const schema = {
  properties: {
    secret: { type: "string" },
    algorithm: { type: "string", enum: ["HS256", "HS512"] },
    count: { type: "integer" },
    enabled: { type: "boolean" },
  },
};

beforeEach(() => localStorage.clear());

it("keeps secrets out of writes while restoring public settings", () => {
  savePreferences(
    "jwt/jwt-encoder",
    "options",
    {
      secret,
      algorithm: "HS256",
      count: "3",
      enabled: "false",
      unknown: secret,
    },
    schema
  );
  expect(JSON.stringify(localStorage)).not.toContain(secret);
  expect(readPreferences("jwt/jwt-encoder", "options", schema)).toEqual({
    algorithm: "HS256",
    count: 3,
    enabled: false,
  });
  savePreferences("jwt/jwt-encoder", "options", { algorithm: secret }, schema);
  expect(localStorage.length).toBe(0);
});

it("migrates previously visited tools without reopening them and preserves unrelated storage", async () => {
  localStorage.setItem(
    "utils.live:tool-options:jwt/jwt-encoder",
    JSON.stringify({ algorithm: "HS256", secret })
  );
  localStorage.setItem(
    "utils.live:tool-input-values:network/curl-builder",
    JSON.stringify({
      url: secret,
      auth: secret,
      headers: secret,
      method: "GET",
    })
  );
  localStorage.setItem("utils.live:tool-options:removed/tool", "broken json");
  localStorage.setItem("unrelated", "keep");
  await migrateLegacyPreferences();
  expect(JSON.stringify(localStorage)).not.toContain(secret);
  expect(
    Object.keys(localStorage).some(
      (k) =>
        k.startsWith("utils.live:tool-options:") ||
        k.startsWith("utils.live:tool-input-values:")
    )
  ).toBe(false);
  expect(localStorage.getItem("unrelated")).toBe("keep");
  expect(readPreferences("jwt/jwt-encoder", "options", schema)).toEqual({
    algorithm: "HS256",
  });
});

it("keeps only declared choices and setup counts from generator inputs", () => {
  const inputs = {
    properties: {
      id: { type: "integer" },
      count: { type: "integer" },
      payload: { type: "string" },
      format: { type: "string", enum: ["hex", "base64"] },
    },
  };
  savePreferences(
    "example/generator",
    "inputs",
    { id: 123456, count: 2, payload: secret, format: "hex" },
    inputs
  );
  expect(readPreferences("example/generator", "inputs", inputs)).toEqual({
    count: 2,
    format: "hex",
  });
});

it.each(["utils.live:preferences:v2:options:", "utils.live:tool-options:"])(
  "migrates stored nautical miles once from %s",
  (prefix) => {
    const id = "math/length-converter";
    const unit = { enum: ["m", "nm", "nmi"] };
    const properties = { from: unit, to: unit };
    localStorage.setItem(
      prefix + id,
      JSON.stringify({ from: "nm", to: "m", value: secret })
    );
    expect(readPreferences(id, "options", { properties })).toEqual({
      from: "nmi",
      to: "m",
    });
    expect(localStorage.getItem(prefix + id)).toBeNull();
    savePreferences(id, "options", { from: "m", to: "nm" }, { properties });
    expect(readPreferences(id, "options", { properties })).toEqual({
      from: "m",
      to: "nm",
    });
  }
);
