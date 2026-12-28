import { preload } from "react-dom";
import { version } from "monaco-editor/package.json";

export const editorPath = `/monaco/${version}/vs`;

// These two small scripts otherwise wait for a series of dependent requests
// after hydration. Only advertise them on a page that mounts a code input.
// React deduplicates hints from the left and right sides of a comparison.
export function preloadEditor(): void {
  preload(editorPath + "/loader.js", { as: "script" });
  preload(editorPath + "/editor/editor.main.js", { as: "script" });
}
