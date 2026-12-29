"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";

export interface ModeProps {
  mode: string;
  setMode: (next: string) => void;
  children: ReactNode;
}

export interface FileModeProps extends ModeProps {
  maxFileSize: number;
}

interface WorkspaceModesProps extends FileModeProps {
  toolId: string;
  options: Record<string, unknown>;
}

const CharsetDetectorModes = dynamic(() =>
  import("./charset-detector-modes").then((m) => m.CharsetDetectorModes)
);
const SriFileModes = dynamic(() =>
  import("./sri-file-modes").then((m) => m.SriFileModes)
);
const Base64FileModes = dynamic(() =>
  import("./base64-file-modes").then((m) => m.Base64FileModes)
);
const RegexTesterModes = dynamic(() =>
  import("./regex-tester-modes").then((m) => m.RegexTesterModes)
);

export function usesOriginalFile(toolId: string): boolean {
  return (
    toolId === "web/sri-hash-generator" ||
    toolId === "encoding/charset-detector" ||
    toolId === "encoding/bom-remover"
  );
}

// Wrap the workspace only. Switching inputs must leave examples, field tables,
// related tools and their in-page links available in every mode.
export function WorkspaceModes({
  toolId,
  options,
  maxFileSize,
  ...tabs
}: WorkspaceModesProps): React.ReactElement {
  if (toolId === "regex/regex-tester")
    return <RegexTesterModes {...tabs} options={options} />;
  if (toolId === "web/sri-hash-generator")
    return <SriFileModes {...tabs} maxFileSize={maxFileSize} />;
  if (
    toolId === "encoding/charset-detector" ||
    toolId === "encoding/bom-remover"
  )
    return (
      <CharsetDetectorModes
        {...tabs}
        maxFileSize={maxFileSize}
        removeOnly={toolId === "encoding/bom-remover"}
      />
    );
  if (/^encoding\/base64(?:url)?-(?:encode|decode)$/.test(toolId))
    return (
      <Base64FileModes {...tabs} maxFileSize={maxFileSize} toolId={toolId} />
    );
  return <>{tabs.children}</>;
}
