import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { verifyReleaseChecks } from "../scripts/verify-release-checks.ts";

const sha = "a".repeat(40);
const names = ["HACS", "Tests", "SonarQube scan", "SonarCloud Code Analysis",
  "Analyze JavaScript and Actions (javascript-typescript)", "Analyze JavaScript and Actions (actions)"];
const passing = () => names.map((name, id) => ({
  id, name, status: "completed", conclusion: "success", head_sha: sha,
  app: { id: name === "SonarCloud Code Analysis" ? 12526 : 15368 },
  check_suite: { id: name.startsWith("Analyze ") ? 20 : 10 },
}));
const workflows = () => ["validate", "codeql"].map((name, index) => ({
  id: index + 1, path: `.github/workflows/${name}.yml`, head_sha: sha,
  head_branch: "main", event: "push", status: "completed", conclusion: "success",
  check_suite_id: (index + 1) * 10,
}));

test("release verification accepts checks issued by the intended apps and main-push workflows", () => {
  assert.doesNotThrow(() => verifyReleaseChecks(passing(), workflows(), sha));
});

test("release verification rejects missing, pending, failed and skipped checks", () => {
  assert.throws(() => verifyReleaseChecks([], workflows(), sha), /HACS/);
  const runs = passing();
  const original = runs.find((run) => run.name === "Tests");
  assert.ok(original);
  for (const [status, conclusion] of [["in_progress", null], ["completed", "failure"], ["completed", "skipped"]] as const) {
    assert.throws(() => verifyReleaseChecks([
      ...runs, { ...original, id: 100, status, conclusion },
    ], workflows(), sha), /Tests/);
  }
});

test("release verification ignores spoofed names and rejects evidence from another commit or workflow", () => {
  const runs = passing();
  const original = runs.find((run) => run.name === "Tests");
  assert.ok(original);
  const invalid = [
    { ...original, app: { id: 99999 } }, { ...original, app: undefined },
    { ...original, head_sha: "b".repeat(40) }, { ...original, check_suite: { id: 999 } },
  ];
  for (const replacement of invalid) {
    assert.throws(() => verifyReleaseChecks(runs.map((run) => run.name === "Tests" ? replacement : run), workflows(), sha), /Tests/);
  }
  assert.doesNotThrow(() => verifyReleaseChecks([
    ...runs, { ...original, id: 100, app: { id: 99999 }, conclusion: "failure" },
  ], workflows(), sha));
});

test("release verification ignores scheduled check results but rejects a newer failed intended run", () => {
  const validate = workflows().find((run) => run.path === ".github/workflows/validate.yml");
  assert.ok(validate);
  const scheduled = { ...validate, id: 100, event: "schedule", check_suite_id: 100, conclusion: "cancelled" };
  const scheduledChecks = passing().map((run) => ({ ...run, id: run.id + 100, check_suite: { id: 100 }, conclusion: "skipped" }));
  assert.doesNotThrow(() => verifyReleaseChecks([
    ...passing(), ...scheduledChecks.filter((run) => run.app.id === 15368),
  ], [...workflows(), scheduled], sha));
  assert.throws(() => verifyReleaseChecks(passing(), [
    ...workflows(), { ...scheduled, event: "push", conclusion: "failure" },
  ], sha), /workflow/);
});

test("release verification rejects non-main or non-push workflow evidence", () => {
  for (const change of [{ head_branch: "feature" }, { event: "pull_request" }, { head_sha: "b".repeat(40) }]) {
    assert.throws(() => verifyReleaseChecks(passing(), workflows().map((run) => ({ ...run, ...change })), sha), /workflow/);
  }
});

test("release CLI reads paginated API data from standard input and fails closed", () => {
  const script = fileURLToPath(new URL("../scripts/verify-release-checks.ts", import.meta.url));
  const runs = passing();
  const valid = { sourceSha: sha, checkPages: [{ check_runs: runs.slice(0, 3) }, { check_runs: runs.slice(3) }], workflowPages: [{ workflow_runs: workflows() }] };
  const result = spawnSync(process.execPath, [script], { input: JSON.stringify(valid), encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /All required CI checks passed/);
  for (const input of ["invalid JSON", JSON.stringify({ sourceSha: sha, checkPages: [], workflowPages: [] })]) {
    assert.notEqual(spawnSync(process.execPath, [script], { input, encoding: "utf8" }).status, 0);
  }
});

test("release verification requires both main CodeQL scan jobs without a PR-only aggregate", () => {
  assert.doesNotThrow(() => verifyReleaseChecks(passing(), workflows(), sha));
  for (const name of names.filter((item) => item.startsWith("Analyze "))) {
    assert.throws(() => verifyReleaseChecks(passing().filter((run) => run.name !== name), workflows(), sha), /Required release check/);
  }
});
