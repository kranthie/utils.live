import { inspectYaml, mapping, type Manifest } from "./inspect-yaml";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Kubernetes YAML manifest to validate"),
});
const outputSchema = z.object({
  output: z.string().describe("Validation results"),
});

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  if (!input.input.trim()) throw new Error("Input cannot be empty");
  const documents = inspectYaml(input.input);
  const reports = documents.map(({ data, line, errors }, index) => {
    const warnings: string[] = [];
    const info: string[] = [];
    const kind = typeof data.kind === "string" ? data.kind.trim() : "";
    const meta = mapping(data.metadata) ? data.metadata : {};
    const spec = mapping(data.spec) ? data.spec : {};
    const malformed = errors.length > 0;
    if (!malformed) {
      if (typeof data.apiVersion !== "string" || !data.apiVersion.trim())
        errors.push("Missing 'apiVersion' field");
      if (!kind) errors.push("Missing 'kind' field");
      if (!mapping(data.metadata)) errors.push("Missing 'metadata' field");
      if (
        !(typeof meta.name === "string" && meta.name.trim()) &&
        !(typeof meta.generateName === "string" && meta.generateName.trim())
      )
        errors.push("Missing 'name' in metadata");
      if (
        !meta.namespace &&
        ![
          "Namespace",
          "Node",
          "ClusterRole",
          "ClusterRoleBinding",
          "PersistentVolume",
        ].includes(kind)
      )
        info.push(
          "No namespace specified. The client context determines the namespace."
        );
      const controller = [
        "Deployment",
        "StatefulSet",
        "DaemonSet",
        "ReplicaSet",
      ].includes(kind);
      const job = kind === "CronJob";
      const templatePath = job
        ? ["spec", "jobTemplate", "spec", "template"]
        : ["spec", "template"];
      const template =
        job && mapping(spec.jobTemplate) && mapping(spec.jobTemplate.spec)
          ? spec.jobTemplate.spec.template
          : spec.template;
      const podPath = mapping(template) ? [...templatePath, "spec"] : ["spec"];
      const pod =
        mapping(template) && mapping(template.spec) ? template.spec : spec;
      const containers: unknown[] = Array.isArray(pod.containers)
        ? pod.containers
        : [];
      if (controller && !mapping(template))
        errors.push("Missing pod template in spec.template.");
      if (
        (controller || job || kind === "Pod" || kind === "Job") &&
        !containers.length
      )
        errors.push("Expected a nonempty containers list in the pod spec.");
      if (
        controller &&
        mapping(spec.selector) &&
        mapping(spec.selector.matchLabels) &&
        mapping(template)
      ) {
        const labels =
          mapping(template.metadata) && mapping(template.metadata.labels)
            ? template.metadata.labels
            : {};
        for (const [key, value] of Object.entries(spec.selector.matchLabels))
          if (labels[key] !== value)
            errors.push(
              "Selector '" + key + "' does not match the pod template labels."
            );
      }
      const location = (path: (string | number)[]): string =>
        "Line " + line(...path) + ": ";
      const reviewContext = (
        context: Manifest,
        path: (string | number)[]
      ): void => {
        if (context.privileged === true)
          warnings.push(
            location([...path, "privileged"]) +
              "privileged mode is a security risk"
          );
        if (context.runAsUser === 0 || context.runAsRoot === true)
          warnings.push(
            location([...path, "runAsUser"]) +
              "Running as root is a security risk"
          );
      };
      if (pod.hostNetwork === true)
        warnings.push(
          location([...podPath, "hostNetwork"]) +
            "hostNetwork usage is discouraged"
        );
      reviewContext(pod, podPath);
      if (mapping(pod.securityContext))
        reviewContext(pod.securityContext, [...podPath, "securityContext"]);
      const seen = new Set<string>();
      const recommendations: string[] = [];
      for (const [i, container] of containers.entries()) {
        const path = [...podPath, "containers", i];
        if (!mapping(container)) {
          errors.push(location(path) + "Each container must be a mapping.");
          continue;
        }
        const name = typeof container.name === "string" ? container.name : "";
        const prefix =
          containers.length > 1
            ? "Container " + (name || String(i + 1)) + ": "
            : "";
        if (!name) errors.push(location(path) + "Missing container name.");
        if (name && seen.has(name))
          errors.push(
            location(path) + "Duplicate container name '" + name + "'."
          );
        seen.add(name);
        if (typeof container.image !== "string" || !container.image.trim())
          errors.push(
            location(path) + "Missing image for container '" + name + "'."
          );
        else if (container.image.endsWith(":latest"))
          warnings.push(
            location([...path, "image"]) + "Avoid using ':latest' image tag"
          );
        if (mapping(container.securityContext))
          reviewContext(container.securityContext, [
            ...path,
            "securityContext",
          ]);
        if (controller) {
          if (
            !mapping(container.resources) ||
            (!container.resources.requests && !container.resources.limits)
          )
            recommendations.push(
              prefix +
                "No resource requests/limits defined - recommended for production"
            );
          if (!mapping(container.livenessProbe))
            recommendations.push(
              prefix + "No livenessProbe defined - recommended for reliability"
            );
          if (!mapping(container.readinessProbe))
            recommendations.push(
              prefix +
                "No readinessProbe defined - recommended for zero-downtime deploys"
            );
          if (
            !mapping(container.securityContext) &&
            !mapping(pod.securityContext)
          )
            info.push(
              prefix +
                "No securityContext defined - consider adding for security hardening"
            );
        }
      }
      if (!mapping(meta.labels) || !Object.keys(meta.labels).length)
        warnings.push(
          "No labels defined - labels are recommended for organization"
        );
      warnings.push(...recommendations);
    }
    const result: string[] = [
      `# Kubernetes Manifest Validation`,
      "",
      `Kind: ${kind || "Unknown"}`,
      `Errors: ${errors.length} | Warnings: ${warnings.length}`,
      "",
    ];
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
    if (errors.length === 0) result.push("\nManifest structure is valid!");

    if (documents.length > 1) result.splice(2, 0, "Document " + (index + 1));
    return result.join("\n");
  });
  return { output: reports.join("\n\n---\n\n") };
}

export const k8sYamlValidator = defineTool({
  meta: {
    id: "devops/k8s-yaml-validator",
    name: "Kubernetes YAML Validator",
    description:
      "Free online Kubernetes YAML validator — lint your K8s manifests for missing fields and best-practice issues instantly in your browser. No data is stored. Checks apiVersion, kind, metadata, labels, resource limits, health probes, security context, and image tags.",
    category: "devops",
    tier: ToolTier.CLIENT,
    keywords: [
      "kubernetes",
      "k8s",
      "yaml",
      "validate",
      "manifest",
      "lint",
      "deployment",
      "security",
      "best-practices",
    ],
    examples: [
      {
        title: "Deployment missing probes + resource limits",
        description:
          "Validate a Deployment that uses :latest tag and lacks labels, resource limits, and health probes",
        input:
          "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\nspec:\n  template:\n    spec:\n      containers:\n        - name: web\n          image: nginx:latest",
        output:
          "# Kubernetes Manifest Validation\n\nKind: Deployment\nErrors: 0 | Warnings: 5\n\n## Warnings\n  - Line 10: Avoid using ':latest' image tag\n  - No labels defined - labels are recommended for organization\n  - No resource requests/limits defined - recommended for production\n  - No livenessProbe defined - recommended for reliability\n  - No readinessProbe defined - recommended for zero-downtime deploys\n\n## Info\n  - No namespace specified. The client context determines the namespace.\n  - No securityContext defined - consider adding for security hardening\n\nManifest structure is valid!",
      },
    ],
    ui: { inputLanguage: "yaml" },
  },
  inputSchema,
  outputSchema,
  execute,
});
