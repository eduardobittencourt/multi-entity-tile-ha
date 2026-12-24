# Development and testing

[Documentation index](../README.md)

## Prerequisites

- Node.js 24 (or current LTS matching `.github/workflows/validate.yml`) and npm.
- Playwright Chromium browser binary.

## Local setup

```sh
npm ci --ignore-scripts
npm run build
npx playwright install chromium
```

## Validation commands

```sh
npm run build
npm run check
npm test
npm run test:coverage
npm run size
npm run benchmark
```

- `npm run build` creates the minified, tree-shaken `multi-entity-tile.js`,
  its external source map, a readable coverage build and the synthetic browser
  fixture. Only the root JavaScript file ships with the card. Commit that file
  alongside source changes.
- `npm run lint` runs Oxlint on `src/`, `scripts/` and `test/`. Correctness
  violations, explicit `any` types and import cycles fail the check.
- `npm run check` runs lint, checks all TypeScript with `strict` and
  `noUncheckedIndexedAccess` enabled, verifies the
  distribution's JavaScript syntax, and compares it with a fresh build. It fails
  if the working-tree artifact is stale; run `npm run build` to regenerate it.
  It does not inspect the Git index or commit: stage the regenerated bundle
  together with the TypeScript changes before committing.
- `npm test` builds first, then runs all `test/*.test.ts` files. Node.js 24
  runs the TypeScript tests directly, including unit tests for configuration
  and visibility dependencies. The browser suite in `test/tile.test.ts` loads
  the minified distribution and synthetic Home Assistant custom elements
  (`test/tile-fixture.ts`) in headless Chromium.
- The invalid state and control examples in `test/tile.test.ts` exercise
  both checks. Each `@ts-expect-error` must correspond to a compile-time error
  during `npm run check`, and the built card must reject the same input in
  Chromium during `npm test`.
- `npm run test:coverage` runs the full suite against the distribution and
  collects Node coverage for TypeScript tools in `scripts/`. It then repeats
  the browser tests against `.build/coverage.js`, built from the same entry
  with minification off. Minification can map executed and unexecuted
  statements onto the same line and hide missed coverage. `test/coverage.ts`
  maps browser coverage back to the TypeScript modules. The command combines
  both reports in `coverage/lcov.info` for SonarQube Cloud.
- `test/build.test.ts` checks for stale artifacts and verifies license notice
  preservation, tree shaking and bundle size reporting.
- `test/coverage.test.ts` checks source maps across multiple files, verifies
  that an uncalled function remains uncovered and rejects reports without
  matching browser data.
- `test/release-checks.test.ts` verifies that publication requires successful
  CI results from the expected apps and main-push workflows, rejects invalid
  evidence, and ignores unrelated scheduled runs.
- `test/publish-release.test.ts` uses a mock GitHub CLI to verify lightweight
  and annotated tags, tag movement before and during upload, API failures, and
  prerelease flags without publishing a release.

## Bundle size and update counts

`npm run size` builds all four combinations of minification and tree shaking
in memory. Compare rows that differ in one setting at a time. The final row
uses the distribution settings. Counts include the generated header and exclude
source maps. Gzip uses Node's default compression settings. Use the same Node
version and lockfile when comparing revisions.

`npm run benchmark` checks the distribution and runs a synthetic Chromium
benchmark against the minified file. For each scenario, it sends 1,000
`hass` snapshots to a card with eight distinct visibility groups and a ninth
control sharing a group. Unrelated updates and hidden control updates should
produce zero Tile writes and zero native condition evaluations. Changing a
single condition without changing its result should evaluate only that group.
Updates to the primary entity should reach the Tile without rechecking
visibility. The benchmark also checks that the Tile and observers survive
these updates and that both controls appear when their shared gate opens.
The assertions use operation counts so machine speed does not affect the
result. Live dashboard latency requires a separate check.

## Testing guidelines

- Handle potentially missing array elements and dictionary entries in the
  card, tests, and tools. Use tuples for fixed positions and check for
  required fixture values before using them in a browser test.
- Automated tests must stay deterministic and self-contained using synthetic
  fixtures — CI must never connect to a live Home Assistant instance.
- Cover configuration validation, editor draft preservation, adapter layout,
  update filtering, visibility observers, and `en` / `pt-BR` localization
  regressions.
- When validating changes against a live Home Assistant dashboard, verify
  rendering, visual editing, and service calls in an isolated view and record
  the tested HA version and browser in the pull request or release notes.
