import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { verifyReleaseChecks } from "../scripts/verify-release-checks.ts";

const names = ["HACS", "Tests", "SonarQube scan", "SonarCloud Code Analysis", "CodeQL",
  "Analyze JavaScript and Actions (javascript-typescript)", "Analyze JavaScript and Actions (actions)"];
const passing = () => names.map((name, id) => ({ id, name, status: "completed", conclusion: "success" }));

test("release verification accepts completed checks and legacy commit statuses", () => {
  assert.doesNotThrow(() => verifyReleaseChecks(passing(), []));
  assert.doesNotThrow(() => verifyReleaseChecks([], names.map((context, id) => ({ id, context, state: "success" }))));
});

test("release verification rejects missing, pending, failed and skipped checks", () => {
  assert.throws(() => verifyReleaseChecks([], []), /HACS/);
  for (const [status, conclusion] of [["in_progress", null], ["completed", "failure"], ["completed", "skipped"]]) {
    const runs = passing();
    assert.throws(() => verifyReleaseChecks([
      ...runs, { id: 100, name: "Tests", status: status!, conclusion },
    ], []), /Tests/);
  }
});

test("release verification uses the latest result and does not reuse older successful runs", () => {
  const statuses = [{ id: 200, context: "Tests", state: "success" }];
  const failed = { id: 100, name: "Tests", status: "completed", conclusion: "failure" };
  assert.throws(() => verifyReleaseChecks([failed, ...passing()], statuses), /Tests/);
  assert.doesNotThrow(() => verifyReleaseChecks([
    failed, ...passing(), { ...failed, id: 101, conclusion: "success" },
  ], statuses));
  const otherRuns = passing().filter((run) => run.name !== "Tests");
  assert.throws(() => verifyReleaseChecks(otherRuns, [
    ...statuses, { id: 201, context: "Tests", state: "pending" },
  ]), /Tests/);
});

test("release CLI reads paginated API data from standard input and fails closed", () => {
  const script = fileURLToPath(new URL("../scripts/verify-release-checks.ts", import.meta.url));
  const runs = passing();
  const valid = { checkPages: [{ check_runs: runs.slice(0, 3) }, { check_runs: runs.slice(3) }], statusPages: [[]] };
  const result = spawnSync(process.execPath, [script], { input: JSON.stringify(valid), encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /All required CI checks passed/);

  for (const input of ["invalid JSON", JSON.stringify({ checkPages: [], statusPages: [] })]) {
    const rejected = spawnSync(process.execPath, [script], { input, encoding: "utf8" });
    assert.notEqual(rejected.status, 0);
  }
});
