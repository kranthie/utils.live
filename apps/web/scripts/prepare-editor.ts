import { cpSync, mkdirSync } from "node:fs";
import { version } from "monaco-editor/package.json";
import { dirname, join } from "node:path";

// Copy the distribution that matches the locked dependency. Both the loader
// and its language workers must be available in the exported site.
const source = dirname(require.resolve("monaco-editor/package.json"));
const target = join("public", "monaco", version);
mkdirSync(target, { recursive: true });
cpSync(join(source, "min", "vs"), join(target, "vs"), { recursive: true });
for (const file of ["LICENSE", "ThirdPartyNotices.txt"]) {
  cpSync(join(source, file), join(target, file));
}
