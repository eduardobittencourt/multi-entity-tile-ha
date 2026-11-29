import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export class CoverageCollector {
  #source;
  #targetPath;
  #totals;
  #hasData = false;

  constructor(sourcePath, relativePath) {
    this.#source = readFileSync(sourcePath, "utf8");
    this.#targetPath = relativePath;
    this.#totals = new Int32Array(this.#source.length).fill(-1);
  }

  addEntries(entries) {
    for (const entry of entries) {
      if (!entry.source || !entry.source.startsWith(this.#source.slice(0, 80))) continue;
      const runCounts = new Int32Array(this.#source.length).fill(-1);
      for (const fn of entry.functions) {
        for (const range of fn.ranges) {
          const start = Math.max(0, Math.min(range.startOffset, this.#source.length));
          const end = Math.max(start, Math.min(range.endOffset, this.#source.length));
          runCounts.fill(range.count, start, end);
        }
      }
      for (let i = 0; i < this.#source.length; i++) {
        if (runCounts[i] < 0) continue;
        this.#totals[i] = (this.#totals[i] < 0 ? 0 : this.#totals[i]) + runCounts[i];
      }
      this.#hasData = true;
    }
  }

  writeLcov(outputPath) {
    if (!this.#hasData) return;
    const lines = this.#source.split("\n");
    const records = [`TN:`, `SF:${this.#targetPath}`];
    let offset = 0;
    let found = 0;
    let hit = 0;
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const start = offset;
      const end = offset + line.length;
      offset = end + 1;
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("//") || /^[{}\[\](),;`]+$/.test(trimmed)) continue;
      let instrumented = false;
      let maxCount = 0;
      for (let i = start; i < end; i++) {
        if (line[i - start] === " " || line[i - start] === "\t") continue;
        const count = this.#totals[i];
        if (count >= 0) {
          instrumented = true;
          if (count > maxCount) maxCount = count;
        }
      }
      if (!instrumented) continue;
      found++;
      if (maxCount > 0) hit++;
      records.push(`DA:${index + 1},${maxCount}`);
    }
    records.push(`LF:${found}`, `LH:${hit}`, "end_of_record", "");
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, records.join("\n"), "utf8");
  }
}
