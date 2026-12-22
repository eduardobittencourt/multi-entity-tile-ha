import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const check = process.argv.includes("--check");
for (const [entry, output] of [
  ["src/multi-entity-tile.ts", "multi-entity-tile.js"],
  ["test/tile-fixture.ts", ".build/tile-fixture.js"],
]) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: [entry!],
    outfile: output,
    bundle: true,
    format: "iife",
    target: "es2022",
    sourcemap: "external",
    write: false,
    legalComments: "inline",
    banner: { js: "// Generated from TypeScript. Run npm run build; do not edit directly." },
  });
  for (const file of result.outputFiles) {
    const path = resolve(root, file.path);
    // Only the public distribution artifact is tracked in Git.
    if (check && output === "multi-entity-tile.js" && path.endsWith(".js")) {
      const current = await readFile(path, "utf8");
      if (current !== file.text) throw new Error("multi-entity-tile.js is stale. Run npm run build.");
    } else {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, file.contents);
    }
  }
}
