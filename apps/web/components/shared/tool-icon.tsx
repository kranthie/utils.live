import { cn } from "@/lib/utils";
import { LucideIcon } from "./lucide-icon";

// The ID, rather than a localized name or emoji, identifies a tool on every
// surface. Categories with a related task share a color.
const categories: Record<string, [string, string]> = {
  json: ["Braces", "teal"],
  encoding: ["Binary", "teal"],
  text: ["Type", "amber"],
  crypto: ["Lock", "blue"],
  jwt: ["Key", "rose"],
  regex: ["Regex", "indigo"],
  color: ["Pipette", "grape"],
  datetime: ["Clock", "blue"],
  identifiers: ["Fingerprint", "amber"],
  diagram: ["GitBranch", "indigo"],
  html: ["Globe", "amber"],
  css: ["Palette", "grape"],
  code: ["FileCode", "teal"],
  yaml: ["FileCode2", "indigo"],
  xml: ["Code2", "amber"],
  csv: ["Table", "teal"],
  markdown: ["FileText", "blue"],
  math: ["Calculator", "indigo"],
  image: ["Image", "rose"],
  svg: ["Shapes", "grape"],
  web: ["Globe2", "blue"],
  api: ["Cloud", "teal"],
  sql: ["Database", "blue"],
  network: ["Network", "indigo"],
  validation: ["CheckCircle", "teal"],
  data: ["Database", "indigo"],
  toml: ["FileCode2", "rose"],
  git: ["GitBranch", "amber"],
  devops: ["Container", "blue"],
  feeds: ["Rss", "amber"],
  communication: ["Mail", "grape"],
  misc: ["Box", "teal"],
  legal: ["Scale", "indigo"],
  reference: ["BookOpen", "blue"],
};

const tools: Record<string, string> = {
  "diagram/qr-code-generator": "QrCode",
  "diagram/barcode-generator": "Barcode",
  "math/prime-factorization": "GitFork",
  "text/diff": "GitCompare",
  "json/diff": "GitCompare",
  "json/validator": "CheckCircle",
  "json/to-csv": "Table",
  "crypto/sha256-hash": "Hash",
  "datetime/cron-next-runs": "CalendarClock",
  "encoding/url-encode": "Code2",
  "image/exif-remover": "ImageOff",
  "json/path-query": "ListTree",
  "json/tree-viewer": "ListTree",
};

export function toolSymbol(id: string): { name: string; tone: string } {
  const category = id.split("/")[0] ?? "";
  const [icon, tone] = categories[category] ?? ["Box", "teal"];
  return { name: tools[id] ?? icon, tone };
}

export function ToolIcon({
  id,
  className,
}: {
  id: string;
  className?: string;
}): React.ReactElement {
  const { name, tone } = toolSymbol(id);
  return (
    <span
      className={cn("tool-icon size-10 [&>svg]:size-5", className)}
      aria-hidden="true"
      data-tone={tone}
    >
      <LucideIcon name={name} strokeWidth={1.8} />
    </span>
  );
}
