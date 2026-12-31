import { yamlText } from "./yaml-scalar";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const dnsName = z
  .string()
  .max(63)
  .regex(
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/,
    "Use a lowercase name with letters, digits or hyphens."
  );
const inputSchema = z.object({
  kind: z
    .enum([
      "Deployment",
      "Service",
      "ConfigMap",
      "Secret",
      "Ingress",
      "CronJob",
      "PersistentVolumeClaim",
    ])
    .default("Deployment")
    .describe("Resource kind"),
  name: dnsName.default("my-app").describe("Resource name"),
  namespace: dnsName.default("default").describe("Namespace"),
  image: z
    .string()
    .regex(/^\S+$/, "Enter a container image without spaces.")
    .default("nginx:1.25")
    .describe("Container image"),
  replicas: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(3)
    .describe("Number of replicas"),
  port: z
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(80)
    .describe("Container port"),
  resources: z.boolean().default(true).describe("Include resource limits"),
  probePath: z
    .string()
    .regex(/^\/\S*$/, "Enter a path starting with a slash.")
    .default("/")
    .describe("HTTP path used for readiness and liveness checks"),
  schedule: z
    .string()
    .trim()
    .min(1)
    .default("0 * * * *")
    .describe("CronJob schedule in five-field cron syntax"),
  storageGi: z
    .number()
    .int()
    .min(1)
    .default(1)
    .describe("Claim size in GiB for a PersistentVolumeClaim"),
  probes: z.boolean().default(true).describe("Include health probes"),
});
const outputSchema = z.object({
  output: z.string().describe("Generated Kubernetes YAML"),
});

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  const lines: string[] = [];
  const name = yamlText(input.name);
  const namespace = yamlText(input.namespace);
  const image = yamlText(input.image);
  if (input.kind === "CronJob" && input.name.length > 52)
    throw new Error("Use at most 52 characters for the CronJob name.");
  switch (input.kind) {
    case "Deployment":
      lines.push("apiVersion: apps/v1");
      lines.push("kind: Deployment");
      lines.push("metadata:");
      lines.push(`  name: ${name}`);
      lines.push(`  namespace: ${namespace}`);
      lines.push("  labels:");
      lines.push(`    app: ${name}`);
      lines.push("spec:");
      lines.push(`  replicas: ${input.replicas}`);
      lines.push("  selector:");
      lines.push("    matchLabels:");
      lines.push(`      app: ${name}`);
      lines.push("  template:");
      lines.push("    metadata:");
      lines.push("      labels:");
      lines.push(`        app: ${name}`);
      lines.push("    spec:");
      lines.push("      containers:");
      lines.push(`        - name: ${name}`);
      lines.push(`          image: ${image}`);
      lines.push("          ports:");
      lines.push(`            - containerPort: ${input.port}`);
      if (input.resources) {
        lines.push("          resources:");
        lines.push("            requests:");
        lines.push("              cpu: 100m");
        lines.push("              memory: 128Mi");
        lines.push("            limits:");
        lines.push("              cpu: 500m");
        lines.push("              memory: 256Mi");
      }
      if (input.probes) {
        lines.push("          livenessProbe:");
        lines.push("            httpGet:");
        lines.push(
          `              path: ${input.probePath === "/" ? "/" : JSON.stringify(input.probePath)}`
        );
        lines.push(`              port: ${input.port}`);
        lines.push("            initialDelaySeconds: 15");
        lines.push("            periodSeconds: 10");
        lines.push("          readinessProbe:");
        lines.push("            httpGet:");
        lines.push(
          `              path: ${input.probePath === "/" ? "/" : JSON.stringify(input.probePath)}`
        );
        lines.push(`              port: ${input.port}`);
        lines.push("            initialDelaySeconds: 5");
        lines.push("            periodSeconds: 5");
      }
      break;
    case "Service":
      lines.push("apiVersion: v1");
      lines.push("kind: Service");
      lines.push("metadata:");
      lines.push(`  name: ${name}`);
      lines.push(`  namespace: ${namespace}`);
      lines.push("spec:");
      lines.push("  type: ClusterIP");
      lines.push("  selector:");
      lines.push(`    app: ${name}`);
      lines.push("  ports:");
      lines.push(`    - port: ${input.port}`);
      lines.push(`      targetPort: ${input.port}`);
      lines.push("      protocol: TCP");
      break;
    case "ConfigMap":
      lines.push("apiVersion: v1");
      lines.push("kind: ConfigMap");
      lines.push("metadata:");
      lines.push(`  name: ${input.name}-config`);
      lines.push(`  namespace: ${namespace}`);
      lines.push("data:");
      lines.push("  APP_ENV: production");
      lines.push(`  APP_PORT: "${input.port}"`);
      break;
    case "Ingress":
      lines.push("apiVersion: networking.k8s.io/v1");
      lines.push("kind: Ingress");
      lines.push("metadata:");
      lines.push(`  name: ${input.name}-ingress`);
      lines.push(`  namespace: ${namespace}`);
      lines.push("  annotations:");
      lines.push("    nginx.ingress.kubernetes.io/rewrite-target: /");
      lines.push("spec:");
      lines.push("  rules:");
      lines.push(`    - host: ${input.name}.example.com`);
      lines.push("      http:");
      lines.push("        paths:");
      lines.push("          - path: /");
      lines.push("            pathType: Prefix");
      lines.push("            backend:");
      lines.push("              service:");
      lines.push(`                name: ${name}`);
      lines.push("                port:");
      lines.push(`                  number: ${input.port}`);
      break;
    case "CronJob":
      if (
        input.schedule.split(/\s+/).length !== 5 ||
        /[\r\n]/.test(input.schedule)
      )
        throw new Error("Use a five-field cron schedule such as 0 * * * *.");
      lines.push(
        "apiVersion: batch/v1",
        "kind: CronJob",
        "metadata:",
        "  name: " + name,
        "  namespace: " + namespace,
        "spec:",
        "  schedule: " + JSON.stringify(input.schedule),
        "  concurrencyPolicy: Forbid",
        "  jobTemplate:",
        "    spec:",
        "      template:",
        "        spec:",
        "          restartPolicy: OnFailure",
        "          containers:",
        "            - name: " + name,
        "              image: " + image,
        "              # Replace this example with a command that completes.",
        '              command: ["echo", "Scheduled task"]'
      );
      if (input.resources)
        lines.push(
          "              resources:",
          "                requests:",
          "                  cpu: 100m",
          "                  memory: 128Mi",
          "                limits:",
          "                  cpu: 500m",
          "                  memory: 256Mi"
        );
      break;
    case "PersistentVolumeClaim":
      lines.push(
        "apiVersion: v1",
        "kind: PersistentVolumeClaim",
        "metadata:",
        "  name: " + name,
        "  namespace: " + namespace,
        "spec:",
        "  accessModes:",
        "    - ReadWriteOnce",
        "  resources:",
        "    requests:",
        "      storage: " + input.storageGi + "Gi"
      );
      break;
    case "Secret":
      lines.push(
        "apiVersion: v1",
        "kind: Secret",
        "metadata:",
        "  name: " + name,
        "  namespace: " + namespace,
        "type: Opaque",
        "stringData:",
        "  # Populate the value in your deployment environment.",
        '  EXAMPLE_VALUE: ""'
      );
      break;
  }
  return { output: lines.join("\n") };
}

export const k8sYamlGenerator = defineTool({
  meta: {
    id: "devops/k8s-yaml-generator",
    name: "Kubernetes YAML Generator",
    description:
      "Free online Kubernetes YAML generator — create K8s manifests for Deployments, Services, ConfigMaps, Secrets, Ingress, CronJobs, and PVCs instantly in your browser. No data is stored. Includes resource limits, liveness/readiness probes, and namespace support.",
    category: "devops",
    tier: ToolTier.CLIENT,
    keywords: [
      "kubernetes",
      "k8s",
      "generate",
      "manifest",
      "deployment",
      "service",
      "ingress",
      "configmap",
      "secret",
      "cronjob",
      "pvc",
    ],
    examples: [
      {
        title: "Deployment with probes + resource limits",
        description:
          "Kubernetes Deployment for an Nginx API with 3 replicas, resource requests/limits, and health probes",
        input: {
          kind: "Deployment",
          name: "my-api",
          namespace: "default",
          image: "nginx:1.25",
          replicas: 3,
          port: 80,
          resources: true,
          probes: true,
        },
        output:
          "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: my-api\n  namespace: default\n  labels:\n    app: my-api\nspec:\n  replicas: 3\n  selector:\n    matchLabels:\n      app: my-api\n  template:\n    metadata:\n      labels:\n        app: my-api\n    spec:\n      containers:\n        - name: my-api\n          image: nginx:1.25\n          ports:\n            - containerPort: 80\n          resources:\n            requests:\n              cpu: 100m\n              memory: 128Mi\n            limits:\n              cpu: 500m\n              memory: 256Mi\n          livenessProbe:\n            httpGet:\n              path: /\n              port: 80\n            initialDelaySeconds: 15\n            periodSeconds: 10\n          readinessProbe:\n            httpGet:\n              path: /\n              port: 80\n            initialDelaySeconds: 5\n            periodSeconds: 5",
      },
    ],
    ui: { outputLanguage: "yaml" },
  },
  inputSchema,
  outputSchema,
  execute,
});
