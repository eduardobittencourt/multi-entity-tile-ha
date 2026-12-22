import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

interface CheckRun { id: number; name: string; status: string; conclusion: string | null }
interface CommitStatus { id: number; context: string; state: string }

const requiredChecks = [
  "HACS", "Tests", "SonarQube scan", "SonarCloud Code Analysis", "CodeQL",
  "Analyze JavaScript and Actions (javascript-typescript)",
  "Analyze JavaScript and Actions (actions)",
];

/** Fail closed unless each required check passed on the selected commit. */
export function verifyReleaseChecks(runs: CheckRun[], statuses: CommitStatus[]) {
  const newestRuns = [...runs].sort((a, b) => b.id - a.id);
  const newestStatuses = [...statuses].sort((a, b) => b.id - a.id);
  for (const name of requiredChecks) {
    const run = newestRuns.find((item) => item.name === name);
    const status = newestStatuses.find((item) => item.context === name);
    const passed = run
      ? run.status === "completed" && run.conclusion === "success"
      : status?.state === "success";
    if (!passed) throw new Error(`Required release check has not passed: ${name}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const checkPages: { check_runs: CheckRun[] }[] = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const statusPages: CommitStatus[][] = JSON.parse(readFileSync(process.argv[3], "utf8"));
  verifyReleaseChecks(checkPages.flatMap((page) => page.check_runs), statusPages.flat());
  console.log("All required CI checks passed for the pinned release commit.");
}
