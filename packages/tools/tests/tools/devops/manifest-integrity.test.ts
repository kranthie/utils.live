import { describe, it, expect } from "vitest";
import { parse } from "yaml";
import type { Tool } from "../../../src/types";
import { executeTool } from "../../../src/core/executor";
import {
  composeGenerator,
  composeValidator,
  containerImageParser,
  dockerfileGenerator,
  dockerfileLinter,
  helmValuesGenerator,
  k8sYamlGenerator,
  k8sYamlValidator,
} from "../../../src/tools/devops";

async function text(
  tool: Tool,
  input: Record<string, unknown>
): Promise<string> {
  const result = await executeTool<{ output: string }>(tool, input);
  if (!result.success) throw new Error(result.error.message);
  return result.data.output;
}

describe("container references and templates", () => {
  it.each([
    ["registry.example:5000/api:1.0", "registry.example:5000/api:1.0"],
    ["localhost:5000/api", "localhost:5000/api:latest"],
    ["[::1]:5050/ops/api:v2", "[::1]:5050/ops/api:v2"],
    ["team/subproject/app:beta", "docker.io/team/subproject/app:beta"],
    ["nginx@sha256:abcdef", "docker.io/library/nginx@sha256:abcdef"],
  ])("preserves the repository path in %s", async (input, fullReference) => {
    expect(
      JSON.parse(await text(containerImageParser, { input }))
    ).toMatchObject({ fullReference });
  });
  it.each([
    "team//image",
    "image:",
    "image@",
    "http://host/app",
    "image name",
    "example.test:99999/app",
  ])("rejects malformed image reference %#", async (input) => {
    expect(await executeTool(containerImageParser, { input })).toMatchObject({
      success: false,
    });
  });
  it("keeps single-stage build and startup paths consistent", async () => {
    const go = await text(dockerfileGenerator, {
      runtime: "go",
      multiStage: false,
    });
    expect(go).toContain("FROM golang:1.22-alpine");
    expect(go).toContain('CMD ["/app/server"]');
    const node = await text(dockerfileGenerator, {
      runtime: "node",
      multiStage: false,
      packageManager: "pnpm",
    });
    expect(node).toContain("pnpm-lock.yaml");
    expect(node).toContain("RUN pnpm build");
    expect(node).not.toContain("npm ci");
  });
  it.each([
    ["rust", "cargo build"],
    ["java", "./mvnw"],
    ["ruby", "rackup"],
    ["php", "composer install"],
    ["dotnet", "dotnet publish"],
    ["static", "/usr/share/nginx/html"],
  ])("produces a runtime-specific %s template", async (runtime, expected) => {
    expect(await text(dockerfileGenerator, { runtime })).toContain(expected);
  });
  it("uses the requested Gradle wrapper", async () => {
    expect(
      await text(dockerfileGenerator, {
        runtime: "java",
        packageManager: "gradle",
      })
    ).toContain("./gradlew");
  });
  it("finds untagged images behind ports and aliases while keeping physical line numbers", async () => {
    const report = await text(dockerfileLinter, {
      input:
        "\n\nFROM --platform=linux/amd64 localhost:5000/app AS builder\nFROM builder\nFROM scratch",
    });
    expect(report).toContain("Line 3 (DL3007)");
    expect(report).toContain("Warnings: 1");
  });
  it("joins line continuations before checking install flags", async () => {
    const report = await text(dockerfileLinter, {
      input:
        "FROM debian:12\nRUN apt-get update \\\n && apt-get install \\\n --no-install-recommends curl",
    });
    expect(report).not.toContain("DL3009");
    expect(report).not.toContain("DL3015");
  });
});

describe("Compose structure", () => {
  it("uses actual services, resolves dependencies and skips comments", async () => {
    const input =
      "# services:\nservices:\n  'api-service':\n    image: api:v1\n    depends_on: [db]\n    # privileged: true\nvolumes:\n  appdata: {}\n";
    const result = await text(composeValidator, { input });
    expect(result).toContain("Services found: api-service\n");
    expect(result).toContain("undefined service 'db'");
    expect(result).not.toContain("privileged mode");
  });
  it.each([
    "# services:\nversion: 3",
    "services: [app]",
    "services: {web: {}, web: {}}",
    "services: [",
  ])("reports malformed or incomplete Compose documents %#", async (input) => {
    const report = await text(composeValidator, { input });
    expect(report).not.toContain("Errors: 0");
    expect(report).not.toContain("No critical issues");
  });
  it("avoids dangling app dependencies when generating only Nginx and data services", async () => {
    const yaml = await text(composeGenerator, {
      appService: false,
      nginx: true,
      redis: true,
      publishDataPorts: false,
    });
    expect(yaml).not.toContain("depends_on:");
    expect(yaml).not.toContain("6379:6379");
    expect(await text(composeValidator, { input: yaml })).toContain(
      "Errors: 0"
    );
  });
  it.each(["postgres", "mysql", "mariadb", "mongodb"])(
    "round-trips a %s stack with local data ports and required passwords",
    async (database) => {
      const yaml = await text(composeGenerator, { database, redis: true });
      expect(parse(yaml)).toMatchObject({
        services: {
          app: { depends_on: { db: { condition: "service_healthy" } } },
          redis: { ports: ["127.0.0.1:6379:6379"] },
        },
      });
      expect(yaml).toContain("DB_PASSWORD:?Set DB_PASSWORD");
      expect(await text(composeValidator, { input: yaml })).toContain(
        "Errors: 0"
      );
    }
  );
  it("catches empty stacks and published port collisions", async () => {
    expect(
      await executeTool(composeGenerator, { appService: false })
    ).toMatchObject({ success: false });
    expect(
      await executeTool(composeGenerator, { appPort: 6379, redis: true })
    ).toMatchObject({ success: false });
  });
});

describe("Kubernetes documents and Helm values", () => {
  it.each([
    "Deployment",
    "Service",
    "ConfigMap",
    "Secret",
    "Ingress",
    "PersistentVolumeClaim",
    "CronJob",
  ])("generates a %s document with usable fields", async (kind) => {
    const yaml = await text(k8sYamlGenerator, {
      kind,
      name: "demo",
      storageGi: 12,
      schedule: "0 6 * * *",
    });
    const parsed: unknown = parse(yaml);
    expect(parsed).toMatchObject({ kind, metadata: { namespace: "default" } });
    if (kind === "CronJob")
      expect(parsed).toMatchObject({
        apiVersion: "batch/v1",
        spec: {
          schedule: "0 6 * * *",
          jobTemplate: {
            spec: { template: { spec: { restartPolicy: "OnFailure" } } },
          },
        },
      });
    if (kind === "Secret")
      expect(parsed).toMatchObject({
        type: "Opaque",
        stringData: { EXAMPLE_VALUE: "" },
      });
    if (kind === "PersistentVolumeClaim")
      expect(parsed).toMatchObject({
        spec: { resources: { requests: { storage: "12Gi" } } },
      });
    expect(await text(k8sYamlValidator, { input: yaml })).toContain(
      "Errors: 0"
    );
  });
  it("validates each manifest separately without borrowing a nested name or comment", async () => {
    const input =
      "apiVersion: v1\nkind: ConfigMap\nmetadata: {name: one}\n---\n# apiVersion: v1\nkind: Pod\nmetadata: {}\nspec:\n  containers: [{name: demo, image: app:v1}]";
    const report = await text(k8sYamlValidator, { input });
    expect(report).toContain("Document 2");
    expect(report).toContain("Missing 'name' in metadata");
    expect(report).toContain("Missing 'apiVersion'");
  });
  it("finds a selector mismatch and a second container missing probes", async () => {
    const input =
      "apiVersion: apps/v1\nkind: Deployment\nmetadata: {name: app}\nspec:\n  selector: {matchLabels: {app: one}}\n  template:\n    metadata: {labels: {app: two}}\n    spec:\n      containers:\n      - {name: main, image: app:v1, readinessProbe: {}}\n      - {name: sidecar, image: proxy:v1}";
    const result = await text(k8sYamlValidator, { input });
    expect(result).toContain("does not match the pod template");
    expect(result).toContain("Container sidecar: No readinessProbe");
  });
  it.each(["1.20", "003", "true", "null", "v2.0"])(
    "keeps tag %s a string after a YAML round trip",
    async (tag) => {
      expect(parse(await text(helmValuesGenerator, { tag }))).toMatchObject({
        image: { tag },
      });
    }
  );
});
