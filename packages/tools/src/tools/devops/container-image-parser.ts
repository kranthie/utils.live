import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z
    .string()
    .describe("Container image reference (e.g., registry/name:tag)"),
});
const outputSchema = z.object({
  output: z.string().describe("Parsed image components"),
});

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  const text = input.input.trim();
  if (!text) throw new Error("Input cannot be empty");

  if (/\s/.test(text) || text.includes("://"))
    throw new Error("Enter an image reference without spaces or a URL scheme.");
  const [source, digest, extra] = text.split("@");
  if (
    extra !== undefined ||
    (digest !== undefined && !/^[A-Za-z][\w.+-]*:[a-zA-Z0-9=_-]+$/.test(digest))
  )
    throw new Error("Use one digest with an algorithm and value.");
  let path = source!;
  let tag = digest ? "" : "latest";
  const colon = path.lastIndexOf(":");
  if (colon > path.lastIndexOf("/")) {
    tag = path.slice(colon + 1);
    path = path.slice(0, colon);
    if (!/^[\w][\w.-]{0,127}$/.test(tag))
      throw new Error(
        "Use a nonempty image tag with letters, digits, dots, underscores or hyphens."
      );
  }
  const parts = path.split("/");
  let registry = "docker.io";
  if (
    parts.length > 1 &&
    (/[.:]/.test(parts[0]!) || parts[0] === "localhost")
  ) {
    registry = parts.shift()!;
    const registryMatch = registry.match(
      /^(?:\[[a-fA-F0-9:]+\]|[a-zA-Z0-9.-]+)(?::(\d+))?$/
    );
    if (
      !registryMatch ||
      (registryMatch[1] && (+registryMatch[1] < 1 || +registryMatch[1] > 65535))
    )
      throw new Error("Check the registry hostname and port.");
  }
  if (
    parts.some((part) => !/^[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*$/.test(part))
  )
    throw new Error(
      "Use lowercase repository names and nonempty path segments."
    );
  const name = parts.pop()!;
  const namespace =
    parts.join("/") || (registry === "docker.io" ? "library" : "");
  const fullRef =
    [registry, namespace, name].filter(Boolean).join("/") +
    (tag ? ":" + tag : "") +
    (digest ? "@" + digest : "");
  const result = {
    registry,
    namespace,
    name,
    tag,
    digest: digest || undefined,
    fullReference: fullRef,
  };

  return { output: JSON.stringify(result, null, 2) };
}

export const containerImageParser = defineTool({
  meta: {
    id: "devops/container-image-parser",
    name: "Container Image Parser",
    description:
      "Free online container image reference parser — break down Docker and OCI image strings into registry, namespace, name, tag, and digest instantly in your browser. No data is stored. Supports Docker Hub, GHCR, ECR, GCR, and custom registries.",
    category: "devops",
    tier: ToolTier.CLIENT,
    keywords: [
      "docker",
      "container",
      "image",
      "parse",
      "registry",
      "tag",
      "oci",
      "docker-hub",
      "ghcr",
      "ecr",
      "gcr",
      "digest",
    ],
    examples: [
      {
        title: "GHCR private registry image",
        description:
          "Parse a GitHub Container Registry image reference into registry, namespace, name, and tag",
        input: "ghcr.io/myorg/api-server:v2.1.0",
        output:
          '{\n  "registry": "ghcr.io",\n  "namespace": "myorg",\n  "name": "api-server",\n  "tag": "v2.1.0",\n  "fullReference": "ghcr.io/myorg/api-server:v2.1.0"\n}',
      },
    ],
    ui: { outputLanguage: "json" },
  },
  inputSchema,
  outputSchema,
  execute,
});
