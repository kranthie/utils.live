import { parseVersion, validPrerelease } from "./semantic-version";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Current semantic version (e.g., 1.2.3)"),
});
const optionsSchema = z.object({
  bump: z
    .enum([
      "major",
      "minor",
      "patch",
      "premajor",
      "preminor",
      "prepatch",
      "prerelease",
    ])
    .default("patch")
    .describe("Bump type"),
  prerelease: z
    .string()
    .default("beta")
    .describe("Label when starting a prerelease"),
});
const outputSchema = z.object({
  output: z.string().describe("Bumped version and info"),
});

function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  const ver = input.input.trim().replace(/^v/, "");
  if (!ver) throw new Error("Input cannot be empty");

  const match = parseVersion(ver);
  if (!match)
    throw new Error(
      `Invalid semver: "${ver}". Expected format: major.minor.patch[-prerelease][+build]`
    );

  let major = BigInt(match[1]!);
  let minor = BigInt(match[2]!);
  let patch = BigInt(match[3]!);
  let pre = match[4] ?? "";
  const bump = options?.bump ?? "patch";
  const preId = options?.prerelease ?? "beta";

  if (
    bump.startsWith("pre") &&
    !(bump === "prerelease" && pre) &&
    !validPrerelease(preId)
  )
    throw new Error(
      "Use a prerelease label such as beta or rc-test with no empty parts or leading zeroes in numeric parts."
    );

  switch (bump) {
    case "major":
      if (!pre || minor || patch) major++;
      minor = 0n;
      patch = 0n;
      pre = "";
      break;
    case "minor":
      if (!pre || patch) minor++;
      patch = 0n;
      pre = "";
      break;
    case "patch":
      if (pre) {
        pre = "";
      } else {
        patch++;
      }
      break;
    case "premajor":
      major++;
      minor = 0n;
      patch = 0n;
      pre = `${preId}.0`;
      break;
    case "preminor":
      minor++;
      patch = 0n;
      pre = `${preId}.0`;
      break;
    case "prepatch":
      patch++;
      pre = `${preId}.0`;
      break;
    case "prerelease": {
      if (pre) {
        const parts = pre.split(".");
        const last = parts.at(-1)!;
        if (/^\d+$/.test(last))
          parts[parts.length - 1] = String(BigInt(last) + 1n);
        else parts.push("0");
        pre = parts.join(".");
      } else {
        patch++;
        pre = `${preId}.0`;
      }
      break;
    }
  }

  const newVersion = `${major}.${minor}.${patch}${pre ? `-${pre}` : ""}`;

  const lines: string[] = [];
  lines.push(`Current: ${ver}`);
  lines.push(`Bump:    ${bump}`);
  lines.push(`New:     ${newVersion}`);
  lines.push("");
  lines.push(`v${newVersion}`);

  return { output: lines.join("\n") };
}

export const semverBumper = defineTool({
  meta: {
    id: "code/semver-bumper",
    name: "Semver Bumper",
    description:
      "Free online semver version bumper — increment major, minor, patch, or prerelease version numbers following semantic versioning rules instantly in your browser. No data is stored.",
    category: "code",
    subgroup: "Version & Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["semver", "version", "bump", "major", "minor", "patch"],
    examples: [
      {
        title: "Bump patch version",
        description: "Increment the patch version of a semver string",
        input: "2.3.1",
        output: "Current: 2.3.1\nBump:    patch\nNew:     2.3.2\n\nv2.3.2",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
