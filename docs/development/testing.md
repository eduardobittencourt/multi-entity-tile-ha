# Development and testing

[Documentation index](../README.md)

## Prerequisites

- Node.js 24 (or current LTS matching `.github/workflows/validate.yml`) and npm.
- Playwright Chromium browser binary.

## Local setup

```sh
npm ci
npx playwright install chromium
```

## Validation commands

```sh
npm run check
npm test
npm run test:coverage
```

- `npm run check` verifies JavaScript syntax with `node --check`.
- `npm test` runs the regression suite in `test/tile.test.mjs` against
  synthetic Home Assistant custom element fixtures (`test/tile-fixture.js`) in
  headless Chromium.
- `npm run test:coverage` runs the same suite with Chromium V8 JS coverage
  enabled and writes `coverage/lcov.info` via `test/coverage.mjs` for
  SonarQube Cloud.

## Testing guidelines

- Automated tests must stay deterministic and self-contained using synthetic
  fixtures — CI must never connect to a live Home Assistant instance.
- Cover configuration validation, editor draft preservation, adapter layout,
  update filtering, visibility observers, and `en` / `pt-BR` localization
  regressions.
- When validating changes against a live Home Assistant dashboard, verify
  rendering, visual editing, and service calls in an isolated view and record
  the tested HA version and browser in the pull request or release notes.
