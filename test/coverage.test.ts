import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { build } from "esbuild";
import { CoverageCollector } from "./coverage.ts";

test("coverage maps a bundled script to each original TypeScript file", async () => {
  const directory = await mkdtemp(join(tmpdir(), "tile-coverage-"));
  try {
    const entry = join(directory, "card.ts");
    const helper = join(directory, "helper.ts");
    const bundle = join(directory, "card.js");
    await writeFile(helper, "export const label: string = 'Tile';\n");
    await writeFile(entry, "import { label } from './helper.ts';\ndocument.title = label;\n");
    await build({ entryPoints: [entry], outfile: bundle, bundle: true, format: "iife", sourcemap: "external" });
    const source = await readFile(bundle, "utf8");
    const collector = new CoverageCollector(bundle);
    collector.addEntries([{
      url: "", scriptId: "1", source,
      functions: [{ functionName: "", isBlockCoverage: true, ranges: [{ startOffset: 0, endOffset: source.length, count: 1 }] }],
    }]);
    const reportPath = join(directory, "lcov.info");
    await collector.writeLcov(reportPath);
    const report = await readFile(reportPath, "utf8");
    for (const path of [entry, helper]) {
      assert.ok(report.includes(`SF:${relative(process.cwd(), path).split("\\").join("/")}`));
    }
    assert.ok(!report.includes("SF:card.js"));
    assert.match(report, /DA:2,1/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("coverage fails when no matching browser script was collected", async () => {
  const collector = new CoverageCollector(fileURLToPath(new URL("../multi-entity-tile.js", import.meta.url)));
  collector.addEntries([{ url: "", scriptId: "2", source: "unrelated script", functions: [] }]);
  await assert.rejects(collector.writeLcov("coverage/missing.info"), /No coverage collected/);
});
