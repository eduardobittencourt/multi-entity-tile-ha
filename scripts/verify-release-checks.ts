import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

interface CheckRun {
  id: number; name: string; status: string; conclusion: string | null;
  head_sha: string; app?: { id: number }; check_suite?: { id: number };
}
interface WorkflowRun {
  id: number; path: string; head_sha: string; head_branch: string; event: string;
  status: string; conclusion: string | null; check_suite_id: number;
}

const validateWorkflow = ".github/workflows/validate.yml";
const codeqlWorkflow = ".github/workflows/codeql.yml";
// GitHub App IDs are verified against the repository's actual check-run metadata.
const actionsApp = 15368;
const requiredChecks: { name: string; app: number; workflow?: string }[] = [
  { name: "HACS", app: actionsApp, workflow: validateWorkflow },
  { name: "Tests", app: actionsApp, workflow: validateWorkflow },
  { name: "SonarQube scan", app: actionsApp, workflow: validateWorkflow },
  { name: "SonarCloud Code Analysis", app: 12526 },
  // The aggregate CodeQL app check is PR-only; main exposes the two scan jobs.
  { name: "Analyze JavaScript and Actions (javascript-typescript)", app: actionsApp, workflow: codeqlWorkflow },
  { name: "Analyze JavaScript and Actions (actions)", app: actionsApp, workflow: codeqlWorkflow },
];

/** Require successful evidence from the intended producers on the pinned commit. */
export function verifyReleaseChecks(runs: CheckRun[], workflows: WorkflowRun[], sha: string) {
  const newestRuns = [...runs].sort((a, b) => b.id - a.id);
  const mainPushes = workflows.filter((run) =>
    run.head_sha === sha && run.head_branch === "main" && run.event === "push")
    .sort((a, b) => b.id - a.id);
  for (const check of requiredChecks) {
    let suite: number | undefined;
    if (check.workflow) {
      const workflow = mainPushes.find((run) => run.path === check.workflow);
      if (workflow?.status !== "completed" || workflow.conclusion !== "success") {
        throw new Error(`Required release workflow has not passed: ${check.workflow}`);
      }
      suite = workflow.check_suite_id;
    }
    const run = newestRuns.find((item) => item.name === check.name &&
      item.app?.id === check.app && item.head_sha === sha &&
      (suite === undefined || item.check_suite?.id === suite));
    if (run?.status !== "completed" || run.conclusion !== "success") {
      throw new Error(`Required release check has not passed: ${check.name}`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { checkPages, workflowPages, sourceSha }: {
    checkPages: { check_runs: CheckRun[] }[];
    workflowPages: { workflow_runs: WorkflowRun[] }[];
    sourceSha: string;
  } = JSON.parse(readFileSync(0, "utf8"));
  verifyReleaseChecks(checkPages.flatMap((page) => page.check_runs),
    workflowPages.flatMap((page) => page.workflow_runs), sourceSha);
  console.log("All required CI checks passed for the pinned release commit.");
}
