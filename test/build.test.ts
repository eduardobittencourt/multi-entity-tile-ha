import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { buildProject, measureBundles } from "../scripts/bundle.ts";

test("the distribution preserves notices and matches the minified, tree-shaken size report", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "tile-build-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "src"));
  await mkdir(join(root, "test"));
  const entry = join(root, "src/multi-entity-tile.ts");
  const output = join(root, "multi-entity-tile.js");
  await writeFile(entry, `/*! @license test notice */
function unusedFunction() { return "unused marker"; }
document.title = "Tile";`);
  await writeFile(join(root, "test/tile-fixture.ts"), 'document.title = "Fixture";');

  await buildProject(root, false);
  await buildProject(root, true);
  const script = await readFile(output);
  assert.match(script.toString(), /@license test notice/);
  assert.doesNotMatch(script.toString(), /unused marker/);
  const sizes = await measureBundles(root);
  assert.equal(sizes.length, 4);
  assert.deepEqual(sizes.find((row) => row.minify && row.treeShaking), {
    minify: true, treeShaking: true, bytes: script.length, gzip: gzipSync(script).length,
  });
  assert.ok(sizes.some((row) => row.minify && !row.treeShaking && row.bytes > script.length));
  assert.equal((await readFile(join(root, ".build/coverage.js"))).length,
    sizes.find((row) => !row.minify && row.treeShaking)?.bytes);

  await writeFile(entry, 'document.title = "Changed";');
  await assert.rejects(buildProject(root, true), /multi-entity-tile.js is stale/);
  assert.deepEqual(await readFile(output), script);
});

test("the size command reports the distribution bytes and gzip size", async () => {
  const script = await readFile("multi-entity-tile.js");
  const report = execFileSync(process.execPath, ["scripts/build.ts", "--size"], { encoding: "utf8" });
  assert.ok(report.includes(`| true | true | ${script.length} | ${gzipSync(script).length} |`));
});
