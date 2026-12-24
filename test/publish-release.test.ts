import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const publisher = fileURLToPath(new URL("../scripts/publish_release.sh", import.meta.url));
const commit = "a".repeat(40);
const mockGh = `#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$TEST_DIRECTORY/calls"
case "$1 $2" in
  'api '*)
    if [[ "$TEST_MODE" == api-failure ]]; then exit 1; fi
    if [[ "$2" == */git/ref/tags/* && "$TEST_MODE" == annotated ]]; then
      printf 'tag\\t%s\\n' bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
    elif [[ "$TEST_MODE" == moved-before || ( "$TEST_MODE" == moved-after && -f "$TEST_DIRECTORY/uploaded" ) ]]; then
      printf 'commit\\t%s\\n' cccccccccccccccccccccccccccccccccccccccc
    else
      printf 'commit\\t%s\\n' "$RELEASE_SHA"
    fi ;;
  'release upload') touch "$TEST_DIRECTORY/uploaded" ;;
  'release create'|'release edit') ;;
  *) exit 1 ;;
esac
`;

function runPublisher(mode: string, prerelease = false) {
  const directory = mkdtempSync(join(tmpdir(), "tile-publish-"));
  try {
    writeFileSync(join(directory, "gh"), mockGh, { mode: 0o700 });
    const asset = join(directory, "multi-entity-tile.js");
    writeFileSync(asset, "// Test release asset\n");
    const result = spawnSync("bash", [publisher, asset], {
      encoding: "utf8",
      env: {
        ...process.env, PATH: `${directory}:${process.env.PATH}`, TEST_DIRECTORY: directory,
        TEST_MODE: mode, GITHUB_REPOSITORY: "example/card", RELEASE_TAG: "v0.2.0",
        RELEASE_SHA: commit, RELEASE_PRERELEASE: String(prerelease),
      },
    });
    return { ...result, calls: readFileSync(join(directory, "calls"), "utf8").trim().split("\n") };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("publisher verifies lightweight and annotated tags before creating and publishing a release", () => {
  for (const mode of ["lightweight", "annotated"]) {
    const result = runPublisher(mode);
    assert.equal(result.status, 0, result.stderr);
    const first = result.calls[0];
    const verification = result.calls.at(-2);
    const publish = result.calls.at(-1);
    assert.ok(first && verification && publish);
    assert.match(first, /git\/ref\/tags\/v0.2.0/);
    assert.match(verification, /git\/(?:ref\/tags|tags)\//);
    assert.match(publish, /release edit .*--draft=false .*--latest$/);
    assert.equal(result.calls.filter((call) => call.includes("/git/ref/tags/")).length, 2);
  }
  const prerelease = runPublisher("lightweight", true);
  assert.equal(prerelease.status, 0, prerelease.stderr);
  const publish = prerelease.calls.at(-1);
  assert.ok(publish);
  assert.match(publish, /--prerelease --latest=false/);
});

test("publisher rejects a moved tag before creating a draft", () => {
  const result = runPublisher("moved-before");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /no longer points/);
  assert.ok(result.calls.every((call) => !call.startsWith("release ")));
});

test("publisher leaves a draft unpublished if its tag moves during upload", () => {
  const result = runPublisher("moved-after");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /no longer points/);
  assert.ok(result.calls.some((call) => call.startsWith("release create")));
  assert.ok(result.calls.some((call) => call.startsWith("release upload")));
  assert.ok(result.calls.every((call) => !call.startsWith("release edit")));
});

test("publisher fails closed if tag resolution fails", () => {
  const result = runPublisher("api-failure");
  assert.notEqual(result.status, 0);
  assert.ok(result.calls.every((call) => !call.startsWith("release ")));
});
