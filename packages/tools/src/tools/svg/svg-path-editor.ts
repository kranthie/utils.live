import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("SVG path 'd' attribute value"),
});

const outputSchema = z.object({
  output: z.string().describe("Parsed path commands with descriptions"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const COMMAND_NAMES: Record<string, string> = {
  M: "Move to (absolute)",
  m: "Move to (relative)",
  L: "Line to (absolute)",
  l: "Line to (relative)",
  H: "Horizontal line to (absolute)",
  h: "Horizontal line to (relative)",
  V: "Vertical line to (absolute)",
  v: "Vertical line to (relative)",
  C: "Cubic bezier (absolute)",
  c: "Cubic bezier (relative)",
  S: "Smooth cubic bezier (absolute)",
  s: "Smooth cubic bezier (relative)",
  Q: "Quadratic bezier (absolute)",
  q: "Quadratic bezier (relative)",
  T: "Smooth quadratic bezier (absolute)",
  t: "Smooth quadratic bezier (relative)",
  A: "Arc (absolute)",
  a: "Arc (relative)",
  Z: "Close path",
  z: "Close path",
};

const PARAMETER_COUNTS: Record<string, number> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};

function parsePath(path: string): Array<{ command: string; params: string }> {
  const commands: Array<{ command: string; params: string }> = [];
  const number = /[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/y;
  let i = 0;
  let command = "";
  const spaces = (): void => {
    while (i < path.length && /[ \r\n\t]/.test(path[i]!)) i++;
  };
  const invalid = (message: string): never => {
    throw new Error("Path character " + (i + 1) + ". " + message);
  };
  while (i < path.length) {
    const explicit = Object.hasOwn(COMMAND_NAMES, path[i]!);
    if (explicit) command = path[i++]!;
    if (!commands.length && command.toUpperCase() !== "M") {
      throw new Error("Start the path with M or m and two coordinates.");
    }
    if (!command) invalid("Expected a path command after closing a subpath.");
    const upper = command.toUpperCase();
    const args: string[] = [];
    for (let j = 0; j < PARAMETER_COUNTS[upper]!; j++) {
      spaces();
      if ((j > 0 || !explicit) && path[i] === ",") {
        i++;
        spaces();
      }
      if (upper === "A" && (j === 3 || j === 4)) {
        // SVG allows adjacent single-digit arc flags, e.g. 01.
        if (path[i] !== "0" && path[i] !== "1")
          invalid("Arc flags must be 0 or 1.");
        args.push(path[i++]!);
      } else {
        number.lastIndex = i;
        const value = number.exec(path)?.[0];
        if (!value || !Number.isFinite(Number(value))) {
          invalid("Expected parameter " + (j + 1) + " for " + command + ".");
        }
        if (upper === "A" && j < 2 && Number(value) < 0) {
          invalid("Arc radii cannot be negative.");
        }
        args.push(value!);
        i = number.lastIndex;
      }
    }
    commands.push({ command, params: args.join(" ") });
    if (commands.length > 100000)
      throw new Error("Analyze a shorter path of up to 100,000 commands.");
    // Further coordinate pairs after a move are implicit line segments.
    if (upper === "M") command = command === "M" ? "L" : "l";
    if (upper === "Z") command = "";
    spaces();
  }
  return commands;
}

function execute(input: Input): Output {
  const pathData = input.input.trim();
  if (!pathData) throw new Error("Path data cannot be empty");
  const commands = parsePath(pathData);

  const lines: string[] = [];
  lines.push("SVG Path Analysis");
  lines.push("=================");
  lines.push("");
  lines.push(`Total commands: ${commands.length}`);
  lines.push(`Path string length: ${pathData.length}`);
  lines.push("");
  lines.push("Commands:");
  lines.push("---------");

  for (let i = 0; i < commands.length; i++) {
    const cmd = commands[i]!;
    const name = COMMAND_NAMES[cmd.command] || "Unknown";
    const params = cmd.params ? ` ${cmd.params}` : "";
    lines.push(`  [${i + 1}] ${cmd.command}${params}`);
    lines.push(`      ${name}`);
  }

  // Statistics
  const commandCounts: Record<string, number> = {};
  for (const cmd of commands) {
    commandCounts[cmd.command] = (commandCounts[cmd.command] || 0) + 1;
  }

  lines.push("");
  lines.push("Statistics:");
  lines.push("-----------");
  for (const [cmd, count] of Object.entries(commandCounts).sort()) {
    lines.push(`  ${cmd}: ${count} (${COMMAND_NAMES[cmd] || "Unknown"})`);
  }

  const hasArcs = commands.some(({ command }) => /a/i.test(command));
  const hasCurves = commands.some(({ command }) => /[cqst]/i.test(command));
  const isClosed =
    commands.at(-1)?.command.toUpperCase() === "Z" &&
    commands.every(
      ({ command }, index) =>
        index === 0 ||
        command.toUpperCase() !== "M" ||
        commands[index - 1]!.command.toUpperCase() === "Z"
    );

  lines.push("");
  lines.push("Properties:");
  lines.push(`  Closed path: ${isClosed ? "Yes" : "No"}`);
  lines.push(`  Has curves: ${hasCurves ? "Yes" : "No"}`);
  lines.push(`  Has arcs: ${hasArcs ? "Yes" : "No"}`);

  return { output: lines.join("\n") };
}

export const svgPathEditor = defineTool({
  meta: {
    id: "svg/svg-path-editor",
    name: "SVG Path Analyzer",
    description:
      "Read the commands in an SVG path, including repeated coordinate groups. Check for invalid parameters, curves, arcs and open subpaths.",
    category: "svg",
    subgroup: "SVG Operations",
    tier: ToolTier.CLIENT,
    keywords: [
      "svg",
      "path",
      "analyze",
      "parse",
      "commands",
      "d-attribute",
      "bezier",
      "arc",
      "moveto",
      "lineto",
      "curveto",
    ],
    examples: [
      {
        title: "Analyze triangle path commands",
        description: "Parse a simple triangle SVG path",
        input: "M 10 80 L 50 10 L 90 80 Z",
        output:
          "SVG Path Analysis\n=================\n\nTotal commands: 4\nPath string length: 25\n\nCommands:\n---------\n  [1] M 10 80\n      Move to (absolute)\n  [2] L 50 10\n      Line to (absolute)\n  [3] L 90 80\n      Line to (absolute)\n  [4] Z\n      Close path\n\nStatistics:\n-----------\n  L: 2 (Line to (absolute))\n  M: 1 (Move to (absolute))\n  Z: 1 (Close path)\n\nProperties:\n  Closed path: Yes\n  Has curves: No\n  Has arcs: No",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
