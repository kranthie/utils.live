import { loader } from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import { editorPath } from "./editor-assets";

// The bundled AMD loader tries paths in order when a script fails.
// Keep the first request identical to the preload. Use the same local file
// under a fixed second URL if the preload failed during a connection change.
interface EditorModules {
  config(options: { paths: Record<string, string | string[]> }): void;
  (
    ids: string[],
    loaded: (editor: typeof Monaco) => void,
    failed: (error: unknown) => void
  ): void;
}

function loadScript(suffix: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = editorPath + "/loader.js" + suffix;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("Editor loader unavailable"));
    };
    document.head.appendChild(script);
  });
}

function isEditorLoader(value: unknown): value is EditorModules {
  return (
    typeof value === "function" &&
    "config" in value &&
    typeof value.config === "function"
  );
}

async function prepare(): Promise<void> {
  await loadScript("").catch(() => loadScript("?retry=1"));
  const amd: unknown = window.require;
  if (!isEditorLoader(amd)) throw new Error("Editor modules unavailable");
  const main = editorPath + "/editor/editor.main";
  amd.config({
    paths: {
      // Ordinary modules can retry the same URL after a transport failure.
      // Only the preloaded scripts need a distinct URL to avoid a failed preload.
      vs: [editorPath, editorPath],
      "vs/editor/editor.main": [main, main + ".js?retry=1"],
    },
  });
  const monaco = await new Promise<typeof Monaco>((resolve, reject) => {
    // The AMD loader does not pass plugin failures to the parent module.
    // Also request the message loader directly so a persistent failure
    // reaches our plain-text notice. AMD shares the request with editor.main.
    amd(["vs/editor/editor.main", "vs/nls.messages-loader"], resolve, reject);
  });
  // Supply an initialized editor to React. Failed downloads stay on our
  // single promise instead of also rejecting inside the React adapter.
  loader.config({ monaco, paths: { vs: editorPath } });
}

let loading: Promise<void> | undefined;

// Share a single attempt and its outcome across both panels and remounts.
export function startEditor(): Promise<void> {
  return (loading ??= prepare());
}
