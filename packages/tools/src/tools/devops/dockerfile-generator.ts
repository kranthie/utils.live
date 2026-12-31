import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  runtime: z
    .enum([
      "node",
      "python",
      "go",
      "rust",
      "java",
      "ruby",
      "php",
      "dotnet",
      "static",
    ])
    .default("node")
    .describe("Runtime"),
  version: z
    .string()
    .regex(/^[A-Za-z0-9_.-]*$/, "Enter a version number or image tag.")
    .default("")
    .describe("Runtime version. Leave blank for a runtime-specific example."),
  port: z
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(3000)
    .describe("Exposed port"),
  multiStage: z.boolean().default(true).describe("Multi-stage build"),
  alpine: z.boolean().default(true).describe("Use Alpine base image"),
  packageManager: z
    .enum([
      "npm",
      "yarn",
      "pnpm",
      "pip",
      "go",
      "cargo",
      "maven",
      "gradle",
      "bundler",
      "composer",
    ])
    .default("npm")
    .describe("Package manager"),
});
const outputSchema = z.object({
  output: z.string().describe("Generated Dockerfile"),
});

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  const defaults = {
    node: "20",
    python: "3.12",
    go: "1.22",
    rust: "1",
    java: "21",
    ruby: "3.3",
    php: "8.3",
    dotnet: "8.0",
    static: "1.27",
  };
  const version = input.version || defaults[input.runtime];
  const suffix = input.alpine ? "-alpine" : "-slim";
  const lines: string[] = [];

  switch (input.runtime) {
    case "node": {
      if (input.multiStage) {
        lines.push(`FROM node:${version}${suffix} AS builder`);
        lines.push("WORKDIR /app");
        if (input.packageManager === "pnpm") {
          lines.push("RUN corepack enable");
          lines.push("COPY package.json pnpm-lock.yaml ./");
          lines.push("RUN pnpm install --frozen-lockfile");
        } else if (input.packageManager === "yarn") {
          lines.push("COPY package.json yarn.lock ./");
          lines.push("RUN yarn install --frozen-lockfile");
        } else {
          lines.push("COPY package.json package-lock.json* ./");
          lines.push("RUN npm ci");
        }
        lines.push("COPY . .");
        const buildCmd =
          input.packageManager === "pnpm"
            ? "pnpm build"
            : input.packageManager === "yarn"
              ? "yarn build"
              : "npm run build";
        lines.push(`RUN ${buildCmd}`);
        lines.push("");
        lines.push(`FROM node:${version}${suffix} AS runner`);
        lines.push("WORKDIR /app");
        lines.push("ENV NODE_ENV=production");
        lines.push(
          "RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 appuser"
        );
        lines.push(
          "COPY --from=builder --chown=appuser:nodejs /app/dist ./dist"
        );
        lines.push(
          "COPY --from=builder --chown=appuser:nodejs /app/node_modules ./node_modules"
        );
        lines.push(
          "COPY --from=builder --chown=appuser:nodejs /app/package.json ./"
        );
        lines.push("USER appuser");
      } else {
        lines.push(`FROM node:${version}${suffix}`);
        lines.push("WORKDIR /app");
        const manager =
          input.packageManager === "pnpm" || input.packageManager === "yarn"
            ? input.packageManager
            : "npm";
        const lock =
          manager === "pnpm"
            ? "pnpm-lock.yaml"
            : manager === "yarn"
              ? "yarn.lock"
              : "package-lock.json";
        if (manager !== "npm") lines.push("RUN corepack enable");
        lines.push("COPY package.json " + lock + " ./");
        lines.push(
          manager === "npm"
            ? "RUN npm ci"
            : "RUN " + manager + " install --frozen-lockfile"
        );
        lines.push("COPY . .");
        lines.push(
          manager === "npm" ? "RUN npm run build" : "RUN " + manager + " build"
        );
        lines.push("ENV NODE_ENV=production", "USER node");
      }
      lines.push(`EXPOSE ${input.port}`);
      lines.push('CMD ["node", "dist/index.js"]');
      break;
    }
    case "python": {
      if (input.multiStage) {
        lines.push(`FROM python:${version}${suffix} AS builder`);
        lines.push("WORKDIR /app");
        lines.push("COPY requirements.txt .");
        lines.push("RUN pip install --no-cache-dir --user -r requirements.txt");
        lines.push("");
        lines.push(`FROM python:${version}${suffix}`);
        lines.push("WORKDIR /app");
        lines.push("COPY --from=builder /root/.local /root/.local");
        lines.push("ENV PATH=/root/.local/bin:$PATH");
      } else {
        lines.push(`FROM python:${version}${suffix}`);
        lines.push("WORKDIR /app");
        lines.push("COPY requirements.txt .");
        lines.push("RUN pip install --no-cache-dir -r requirements.txt");
      }
      lines.push("COPY . .");
      lines.push(`EXPOSE ${input.port}`);
      lines.push('CMD ["python", "app.py"]');
      break;
    }
    case "go": {
      lines.push(
        "FROM golang:" +
          version +
          (input.alpine ? "-alpine" : "") +
          (input.multiStage ? " AS builder" : "")
      );
      lines.push("WORKDIR /app");
      lines.push("COPY go.mod go.sum ./");
      lines.push("RUN go mod download");
      lines.push("COPY . .");
      lines.push("RUN CGO_ENABLED=0 GOOS=linux go build -o /app/server .");
      if (input.multiStage) {
        lines.push("");
        lines.push("FROM scratch");
        lines.push("COPY --from=builder /app/server /server");
      }
      lines.push(`EXPOSE ${input.port}`);
      lines.push(input.multiStage ? 'CMD ["/server"]' : 'CMD ["/app/server"]');
      break;
    }
    case "static": {
      lines.push("# Copy a prebuilt site from dist into Nginx.");
      lines.push("FROM nginx:" + version + (input.alpine ? "-alpine" : ""));
      lines.push("COPY dist/ /usr/share/nginx/html/");
      if (input.port !== 80)
        lines.push(
          "RUN sed -i 's/80;/" +
            input.port +
            ";/g' /etc/nginx/conf.d/default.conf"
        );
      lines.push("EXPOSE " + input.port);
      break;
    }
    case "ruby": {
      lines.push(
        "# ruby Dockerfile for a Rack application",
        "FROM ruby:" + version + suffix,
        "WORKDIR /app",
        "COPY Gemfile Gemfile.lock ./",
        "RUN bundle install",
        "COPY . .",
        "EXPOSE " + input.port,
        "CMD " +
          JSON.stringify([
            "bundle",
            "exec",
            "rackup",
            "-o",
            "0.0.0.0",
            "-p",
            String(input.port),
          ])
      );
      break;
    }
    case "php": {
      lines.push("# PHP development example with a public document root");
      const image =
        "FROM php:" + version + "-cli" + (input.alpine ? "-alpine" : "");
      lines.push(
        image + (input.multiStage ? " AS dependencies" : ""),
        "WORKDIR /app",
        "COPY --from=composer:2 /usr/bin/composer /usr/bin/composer",
        "COPY . .",
        "RUN composer install --no-dev --no-interaction --prefer-dist"
      );
      if (input.multiStage)
        lines.push(
          "",
          image,
          "WORKDIR /app",
          "COPY --from=dependencies /app ./"
        );
      lines.push(
        "EXPOSE " + input.port,
        "CMD " +
          JSON.stringify(["php", "-S", "0.0.0.0:" + input.port, "-t", "public"])
      );
      break;
    }
    case "dotnet": {
      lines.push(
        "# Replace App.dll with the assembly name from your project.",
        "FROM mcr.microsoft.com/dotnet/sdk:" +
          version +
          (input.alpine ? "-alpine" : "") +
          (input.multiStage ? " AS builder" : ""),
        "WORKDIR /src",
        "COPY . .",
        "RUN dotnet publish -c Release -o /app"
      );
      if (input.multiStage)
        lines.push(
          "",
          "FROM mcr.microsoft.com/dotnet/aspnet:" +
            version +
            (input.alpine ? "-alpine" : ""),
          "COPY --from=builder /app /app"
        );
      lines.push(
        "WORKDIR /app",
        "ENV ASPNETCORE_URLS=http://+:" + input.port,
        "EXPOSE " + input.port,
        'ENTRYPOINT ["dotnet","App.dll"]'
      );
      break;
    }
    case "java": {
      const gradle = input.packageManager === "gradle";
      lines.push(
        "# This example expects a single executable JAR.",
        "FROM eclipse-temurin:" +
          version +
          "-jdk" +
          (input.alpine ? "-alpine" : "") +
          (input.multiStage ? " AS builder" : ""),
        "WORKDIR /app",
        "COPY . .",
        gradle
          ? "RUN ./gradlew build -x test && cp build/libs/*.jar /app/service.jar"
          : "RUN ./mvnw -DskipTests package && cp target/*.jar /app/service.jar"
      );
      if (input.multiStage)
        lines.push(
          "",
          "FROM eclipse-temurin:" +
            version +
            "-jre" +
            (input.alpine ? "-alpine" : ""),
          "COPY --from=builder /app/service.jar /app/service.jar"
        );
      lines.push(
        "EXPOSE " + input.port,
        'ENTRYPOINT ["java","-jar","/app/service.jar"]'
      );
      break;
    }
    case "rust": {
      lines.push(
        "# Change server to your Cargo binary target.",
        "FROM rust:" +
          version +
          suffix +
          (input.multiStage ? " AS builder" : ""),
        "WORKDIR /app"
      );
      if (input.alpine) lines.push("RUN apk add --no-cache musl-dev");
      lines.push("COPY . .", "RUN cargo build --release --locked --bin server");
      if (input.multiStage)
        lines.push(
          "",
          input.alpine ? "FROM alpine:3" : "FROM debian:bookworm-slim",
          "COPY --from=builder /app/target/release/server /server"
        );
      lines.push(
        "EXPOSE " + input.port,
        input.multiStage
          ? 'CMD ["/server"]'
          : 'CMD ["/app/target/release/server"]'
      );
      break;
    }
  }

  return { output: lines.join("\n") };
}

export const dockerfileGenerator = defineTool({
  meta: {
    id: "devops/dockerfile-generator",
    name: "Dockerfile Generator",
    description:
      "Free online Dockerfile generator — create production-ready Dockerfiles instantly in your browser. No data is stored. Supports Node.js, Python, Go, Rust, Java, Ruby, PHP, and .NET with multi-stage builds, Alpine images, and non-root users.",
    category: "devops",
    tier: ToolTier.CLIENT,
    keywords: [
      "docker",
      "dockerfile",
      "container",
      "generate",
      "build",
      "multi-stage",
      "alpine",
      "production",
      "node",
      "python",
      "go",
      "rust",
    ],
    examples: [
      {
        title: "Node.js pnpm multi-stage build",
        description:
          "Production Dockerfile for Node.js 20 with pnpm, multi-stage build, Alpine base, and non-root user",
        input: {
          runtime: "node",
          version: "20",
          port: 3000,
          multiStage: true,
          alpine: true,
          packageManager: "pnpm",
        },
        output:
          'FROM node:20-alpine AS builder\nWORKDIR /app\nRUN corepack enable\nCOPY package.json pnpm-lock.yaml ./\nRUN pnpm install --frozen-lockfile\nCOPY . .\nRUN pnpm build\n\nFROM node:20-alpine AS runner\nWORKDIR /app\nENV NODE_ENV=production\nRUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 appuser\nCOPY --from=builder --chown=appuser:nodejs /app/dist ./dist\nCOPY --from=builder --chown=appuser:nodejs /app/node_modules ./node_modules\nCOPY --from=builder --chown=appuser:nodejs /app/package.json ./\nUSER appuser\nEXPOSE 3000\nCMD ["node", "dist/index.js"]',
      },
    ],
    ui: { outputLanguage: "dockerfile" },
  },
  inputSchema,
  outputSchema,
  execute,
});
