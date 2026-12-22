import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import type { BrowserCoverageEntry } from "./types.ts";
import v8ToIstanbul from "v8-to-istanbul";

/** Map browser coverage back to the TypeScript source used by static analysis. */
export class CoverageCollector {
  #source: string;
  #sourcePath: string;
  #entries: BrowserCoverageEntry[] = [];

  constructor(sourcePath: string) {
    this.#sourcePath = sourcePath;
    this.#source = readFileSync(sourcePath, "utf8");
  }

  addEntries(entries: BrowserCoverageEntry[]) {
    this.#entries.push(...entries.filter((entry) => entry.source?.startsWith(this.#source)));
  }

  async writeLcov(outputPath: string) {
    if (!this.#entries.length) throw new Error("No coverage collected for the distribution artifact.");
    const files = new Map<string, Map<number, number>>();
    for (const entry of this.#entries) {
      const converter = v8ToIstanbul(this.#sourcePath, 0, {
        source: this.#source,
        originalSource: "",
        sourceMap: { sourcemap: JSON.parse(readFileSync(`${this.#sourcePath}.map`, "utf8")) },
      });
      await converter.load();
      converter.applyCoverage(entry.functions);
      for (const [path, file] of Object.entries(converter.toIstanbul())) {
        const totals = files.get(path) ?? new Map<number, number>();
        files.set(path, totals);
        for (const [id, statement] of Object.entries(file.statementMap)) {
          const line = statement.start.line;
          totals.set(line, (totals.get(line) ?? 0) + (file.s[id] ?? 0));
        }
      }
    }
    const records: string[] = [];
    for (const [path, totals] of files) {
      records.push("TN:", `SF:${relative(process.cwd(), path).split("\\").join("/")}`);
      for (const [line, count] of [...totals].sort(([a], [b]) => a - b)) records.push(`DA:${line},${count}`);
      records.push(`LF:${totals.size}`, `LH:${[...totals.values()].filter((count) => count > 0).length}`, "end_of_record", "");
    }
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, records.join("\n"), "utf8");
  }
}
