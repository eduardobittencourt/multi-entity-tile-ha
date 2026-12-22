import assert from "node:assert/strict";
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
