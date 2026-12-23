# Development and testing

[Documentation index](../README.md)

## Prerequisites

- Node.js 24 (or current LTS matching `.github/workflows/validate.yml`) and npm.
- Playwright Chromium browser binary.

## Local setup

```sh
npm ci
npm run build
npx playwright install chromium
```

## Validation commands

```sh
npm run build
npm run check
npm test
npm run test:coverage
```

- `npm run build` bundles the TypeScript card into `multi-entity-tile.js`,
  creates its source map, and compiles the synthetic browser fixture into `.build/`.
  Commit the generated root JavaScript file alongside source changes.
- `npm run check` checks all TypeScript with `strict: true`, verifies the
  distribution's JavaScript syntax, and compares it with a fresh build. It fails
  if the working-tree artifact is stale; run `npm run build` to regenerate it.
  It does not inspect the Git index or commit: stage the regenerated bundle
  together with the TypeScript changes before committing.
- `npm test` builds first, then runs the regression suite in `test/tile.test.ts` against
  synthetic Home Assistant custom element fixtures (`test/tile-fixture.ts`) in
  headless Chromium. Tests and build tools run directly on Node.js 24 using
  native type stripping; `tsc` performs the separate type check.
- The invalid state and control examples in `test/tile.test.ts` exercise
  both checks. Each `@ts-expect-error` must correspond to a compile-time error
  during `npm run check`, and the built card must reject the same input in
  Chromium during `npm test`.
- `npm run test:coverage` runs the same suite with Chromium V8 JS coverage
  enabled and writes `coverage/lcov.info` via `test/coverage.ts` for
  SonarQube Cloud. The suite verifies that the report lists every TypeScript
  module in the card's source map.
- `test/coverage.test.ts` checks source-map coverage for bundles containing
  multiple TypeScript files and rejects reports without matching browser data.

- `test/release-checks.test.ts` verifies that publication requires successful
  CI results from the expected apps and main-push workflows, rejects invalid
  evidence, and ignores unrelated scheduled runs.

- `test/publish-release.test.ts` uses a mock GitHub CLI to verify lightweight
  and annotated tags, tag movement before and during upload, API failures, and
  prerelease flags without publishing a release.

## Testing guidelines

- Automated tests must stay deterministic and self-contained using synthetic
  fixtures — CI must never connect to a live Home Assistant instance.
- Cover configuration validation, editor draft preservation, adapter layout,
  update filtering, visibility observers, and `en` / `pt-BR` localization
  regressions.
- When validating changes against a live Home Assistant dashboard, verify
  rendering, visual editing, and service calls in an isolated view and record
  the tested HA version and browser in the pull request or release notes.
