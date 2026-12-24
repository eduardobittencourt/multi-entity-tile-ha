# CI and analysis

[Documentation index](../README.md)

`.github/workflows/validate.yml` defines HACS plugin validation (`HACS`),
lint, strict TypeScript and generated-artifact checks, synthetic update
benchmarks, and regression tests with LCOV coverage (`Tests`). The workflow
also runs SonarQube Cloud analysis (`SonarQube scan`).
`.github/workflows/codeql.yml` analyzes JavaScript/TypeScript
and GitHub Actions with `security-extended` queries.

Use the workflow files and `package.json` as the authoritative source for pinned
action SHAs, Node version, and check names.

The `Tests` job posts raw and gzip bundle sizes to the job summary. Size
measurements are informational. The update benchmark fails the job if
observed work differs from the expected operation counts. See
[development and testing](testing.md#bundle-size-and-update-counts) for local
reproduction.

## Security boundaries in CI

- All third-party GitHub Actions are pinned to full commit SHAs and restricted
  by the repository's Actions allowlist with SHA pinning enforced.
- Dependency installation uses `npm ci --ignore-scripts` so package lifecycle
  scripts do not execute during CI installation. The build and lint steps
  use the locked platform-specific esbuild and Oxlint packages.
- Workflows declare `permissions: contents: read` at the top level and pass
  `persist-credentials: false` to `actions/checkout`.
- `SONAR_TOKEN` is stored as a GitHub repository secret and is never exposed to
  untrusted fork pull requests. The `SonarQube scan` job runs on `main`,
  `workflow_dispatch`, scheduled runs on the default branch, and same-repository
  pull requests only. Scheduled validation includes SonarQube so it cannot
  cause an event-filter skip to replace a successful main-push scan. A failed
  prerequisite can still skip the scan. Scheduled runs have a separate
  concurrency group from main pushes.
- Releases resolve tags only to ancestors of the dispatching main revision.
  A separate read-only job verifies the pinned commit's successful CI checks
  through the GitHub API, without executing code or restoring caches from the
  selected tag. The publisher stages its tracked module from a fresh checkout
  and executes only the main-branch publishing script.
- Dependabot updates `npm` and `github-actions` weekly; PRs are reviewed and
  merged manually and never trigger releases automatically.

`scripts/verify-release-checks.ts` lists the CI checks required for publication.
Keep these names aligned with the validation and CodeQL workflows. Evidence
must come from the pinned GitHub Actions or SonarQube App IDs. Actions checks
must belong to the latest main-push run of the intended workflow on the exact
release commit, and that run must have succeeded. Commit statuses and checks
from other issuers, workflows, events, branches, or commits cannot substitute
for those results. CodeQL is verified through both main-push analysis jobs;
its aggregate app check exists only on pull requests.

## SonarQube Cloud setup

Analysis settings live in `sonar-project.properties`; review settings live in
`.coderabbit.yaml`.

1. Bind `eduardobittencourt/multi-entity-tile-ha` in SonarQube Cloud under the
   `eduardobittencourt` organization with CI-based analysis (leave automatic
   analysis disabled).
2. Configure the built-in **Sonar way** quality gate and `previous_version`
   new-code period.
3. Save the project token in the repository's `SONAR_TOKEN` secret.
4. Keep both `SonarQube scan` (GitHub Actions) and `SonarCloud Code Analysis`
   (SonarQube Cloud GitHub App) aligned with the `Protect main` ruleset once
   bound.

CI supplies `package.json`'s `version`, full Git history (`fetch-depth: 0`),
and `coverage/lcov.info` produced by `npm run test:coverage`. The scanner uses
`-Dsonar.qualitygate.wait=true` so rejected quality gates fail the job.

Static analysis targets `src/` and the TypeScript build tools. The generated
root JavaScript is excluded to avoid duplicate findings. CI tests the
minified artifact, then maps browser coverage from the unminified build to
`src/` and combines it with Node coverage for `scripts/` before the scan.
