import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const card = "src/multi-entity-tile.ts";
const distribution = "multi-entity-tile.js";

async function bundle(root: string, entry: string, output: string, minify: boolean, treeShaking = true) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    outfile: output,
    bundle: true,
    minify,
    treeShaking,
    format: "iife",
    target: "es2022",
    sourcemap: "external",
    write: false,
    legalComments: "inline",
    banner: { js: "// Generated from TypeScript. Run npm run build; do not edit directly." },
  });
  return result.outputFiles;
}

export async function measureBundles(root: string) {
  const sizes = [];
  for (const minify of [false, true]) {
    for (const treeShaking of [false, true]) {
      const files = await bundle(root, card, distribution, minify, treeShaking);
      const script = files.find((file) => file.path.endsWith(".js"));
      if (!script) throw new Error("Missing card bundle");
      sizes.push({ minify, treeShaking, bytes: script.contents.length, gzip: gzipSync(script.contents).length });
    }
  }
  return sizes;
}

export async function buildProject(root: string, check: boolean) {
  for (const [entry, output] of [
    [card, distribution],
    // Minification merges statements and can hide unexecuted lines in V8 coverage.
    [card, ".build/coverage.js"],
    ["test/tile-fixture.ts", ".build/tile-fixture.js"],
  ] as const) {
    for (const file of await bundle(root, entry, output, output === distribution)) {
      const path = resolve(root, file.path);
      // Only the public distribution artifact is tracked in Git.
      if (check && path === resolve(root, distribution)) {
        const current = await readFile(path, "utf8");
        if (current !== file.text) throw new Error("multi-entity-tile.js is stale. Run npm run build.");
      } else {
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, file.contents);
      }
    }
  }
}
