import { inspectYaml, mapping } from "./inspect-yaml";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("docker-compose YAML content"),
});
const outputSchema = z.object({
  output: z.string().describe("Validation results"),
});

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  if (!input.input.trim()) throw new Error("Input cannot be empty");
  const docs = inspectYaml(input.input);
  const { data, line } = docs[0]!;
  const errors = docs.flatMap((doc) => doc.errors);
  if (docs.length > 1) errors.push("Validate one Compose document at a time.");
  const warnings: string[] = [];
  const info: string[] = [];
  const definitions = mapping(data.services) ? data.services : {};
  const services = Object.keys(definitions);
  if (!errors.length && !services.length)
    errors.push("Missing 'services' key or empty services mapping.");
  if (typeof data.version === "number" || typeof data.version === "string") {
    const version = String(data.version);
    if (/^2(?:\.|$)/.test(version))
      warnings.push(
        "Line " +
          line("version") +
          ": The version field is outdated. Compose V2 can omit it."
      );
    else
      info.push(
        "Line " +
          line("version") +
          ": The version field is optional in Compose V2."
      );
  }

  for (const name of services) {
    const service = definitions[name];
    if (!mapping(service)) {
      errors.push("Service '" + name + "' must be a YAML mapping.");
      continue;
    }
    const location = (key: string): string =>
      "Line " + line("services", name, key) + ": ";
    if (typeof service.image === "string" && service.image.endsWith(":latest"))
      warnings.push(
        location("image") +
          "Avoid using ':latest' tag for image in service '" +
          name +
          "'"
      );
    if (service.container_name)
      info.push(
        location("container_name") +
          "container_name specified for '" +
          name +
          "'. This prevents scaling."
      );
    if (service.privileged === true)
      warnings.push(
        location("privileged") +
          "privileged mode is enabled for '" +
          name +
          "'. This is a security risk."
      );

    const depends = service.depends_on;
    if (depends !== undefined && !mapping(depends) && !Array.isArray(depends))
      errors.push(
        location("depends_on") +
          "Expected a list or mapping of service names for '" +
          name +
          "'."
      );
    const dependencies: unknown[] = Array.isArray(depends)
      ? depends
      : mapping(depends)
        ? Object.keys(depends)
        : [];
    for (const dep of dependencies) {
      if (typeof dep !== "string") {
        errors.push(
          location("depends_on") + "Use service names in the dependency list."
        );
        continue;
      }
      if (dep === name) {
        errors.push(
          location("depends_on") + "Service '" + name + "' depends on itself."
        );
        continue;
      }
      if (!Object.hasOwn(definitions, dep)) {
        const details = mapping(depends) ? depends[dep] : undefined;
        const list =
          mapping(details) && details.required === false ? info : errors;
        list.push(
          location("depends_on") +
            "Service '" +
            name +
            "' references undefined service '" +
            dep +
            "'."
        );
      }
    }
    if (service.ports !== undefined && !Array.isArray(service.ports))
      errors.push(location("ports") + "Use a list for published ports.");
    if (Array.isArray(service.ports)) {
      for (const [i, entry] of service.ports.entries()) {
        const port =
          typeof entry === "string"
            ? entry
            : mapping(entry) &&
                (typeof entry.published === "string" ||
                  typeof entry.published === "number") &&
                (typeof entry.target === "string" ||
                  typeof entry.target === "number") &&
                !entry.host_ip
              ? String(entry.published) + ":" + String(entry.target)
              : "";
        if (/^\d+:\d+(?:\/(?:tcp|udp))?$/.test(port))
          info.push(
            "Line " +
              line("services", name, "ports", i) +
              ": Port " +
              port +
              " binds to all interfaces. Consider binding to 127.0.0.1 for local-only access."
          );
      }
    }
  }

  const result: string[] = ["# docker-compose Validation", ""];
  result.push(
    `Services found: ${services.length > 0 ? services.join(", ") : "none"}`
  );
  result.push(
    `Errors: ${errors.length} | Warnings: ${warnings.length} | Info: ${info.length}`
  );
  result.push("");

  if (errors.length > 0) {
    result.push("## Errors");
    errors.forEach((e) => result.push(`  - ${e}`));
    result.push("");
  }
  if (warnings.length > 0) {
    result.push("## Warnings");
    warnings.forEach((w) => result.push(`  - ${w}`));
    result.push("");
  }
  if (info.length > 0) {
    result.push("## Info");
    info.forEach((i) => result.push(`  - ${i}`));
  }
  if (errors.length === 0 && warnings.length === 0)
    result.push("No critical issues found!");

  return { output: result.join("\n") };
}

export const composeValidator = defineTool({
  meta: {
    id: "devops/compose-validator",
    name: "Docker Compose Validator",
    description:
      "Free online Docker Compose validator — lint your docker-compose.yaml for common issues instantly in your browser. No data is stored. Detects :latest tags, privileged mode, outdated versions, port binding risks, and mixed indentation.",
    category: "devops",
    tier: ToolTier.CLIENT,
    keywords: [
      "docker",
      "compose",
      "validate",
      "yaml",
      "check",
      "lint",
      "docker-compose",
      "security",
      "best-practices",
    ],
    examples: [
      {
        title: "Catch security and best-practice issues",
        description:
          "Detect :latest image tag, privileged mode, and port binding to all interfaces in a Compose file",
        input:
          'services:\n  web:\n    image: nginx:latest\n    ports:\n      - "80:80"\n    privileged: true',
        output:
          "# docker-compose Validation\n\nServices found: web\nErrors: 0 | Warnings: 2 | Info: 1\n\n## Warnings\n  - Line 3: Avoid using ':latest' tag for image in service 'web'\n  - Line 6: privileged mode is enabled for 'web'. This is a security risk.\n\n## Info\n  - Line 5: Port 80:80 binds to all interfaces. Consider binding to 127.0.0.1 for local-only access.",
      },
    ],
    ui: { inputLanguage: "yaml" },
  },
  inputSchema,
  outputSchema,
  execute,
});
