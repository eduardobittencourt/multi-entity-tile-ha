import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { buildProject } from "../scripts/bundle.ts";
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

test("the coverage build distinguishes executed code from an uncalled function", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "tile-coverage-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "src"));
  await mkdir(join(root, "test"));
  await writeFile(join(root, "src/multi-entity-tile.ts"), `import { onClick } from "./helper.ts";
document.addEventListener("click", onClick);`);
  const helper = join(root, "src/helper.ts");
  await writeFile(helper, `document.title = "loaded";
export function onClick() {
  document.title = "clicked";
}`);
  await writeFile(join(root, "test/tile-fixture.ts"), "");
  await buildProject(root, false);

  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const bundle = join(root, ".build/coverage.js");
  const collector = new CoverageCollector(bundle);
  await page.coverage.startJSCoverage();
  await page.addScriptTag({ path: bundle });
  assert.equal(await page.title(), "loaded");
  collector.addEntries(await page.coverage.stopJSCoverage());
  const output = join(root, "coverage.info");
  await collector.writeLcov(output);
  const report = await readFile(output, "utf8");
  const source = relative(process.cwd(), helper).replaceAll("\\", "/");
  const record = report.split("end_of_record").find((file) => file.includes(`SF:${source}\n`));
  assert.ok(record);
  assert.match(record, /^DA:1,[1-9]\d*$/m);
  assert.match(record, /^DA:3,0$/m);
});
