# Contributing

Bug reports, documentation improvements, localization updates, and original
code contributions are welcome. Search existing issues and use the repository's
bug or feature forms where available. Include your card version, Home Assistant
version, browser/device, sanitized YAML configuration, and reproducible steps.

## Before starting

Read [AGENTS.md](AGENTS.md) for implementation guardrails and
[architecture](docs/reference/architecture.md) for component boundaries.
Do not post access tokens, private URLs, personal identifiers, or Home
Assistant backups. Report vulnerabilities privately through
[SECURITY.md](SECURITY.md).

## Development

Fork the repository and create a focused branch from `main`. Follow
[development and testing](docs/development/testing.md) for the test setup and
validation commands. Use the synthetic Home Assistant frontend fixtures for
automated tests; CI must not require a live Home Assistant instance. Keep
live-dashboard observations separate from automated test results.

Preserve backward compatibility for saved card configurations (including legacy
controls and per-control visibility conditions). Cover behavior changes, editor
validation, and update filtering with meaningful regression tests. Keep the
runtime module self-contained with zero runtime dependencies. Author changes in
TypeScript under `src/`, keep strict type checking enabled, and run
`npm run build` to update the tracked JavaScript distribution artifact.
Preserve license notices.

## Documentation

Write public documentation and code comments in English. UI localization uses
English as the primary language with `pt-BR` localized in `src/multi-entity-tile.ts`.
Use [docs/README.md](docs/README.md) to choose a location: `guides/` for usage,
`reference/` for current architecture and security, `development/` for testing,
CI, and releases. Update incoming links when moving a guide.

Keep documentation aligned with the implemented behavior. Keep supported
migration steps and compatibility limits explicit; put release history in
[CHANGELOG.md](CHANGELOG.md) and test results in PRs or release notes. Do not
add investigation diaries, local lab setups, personal dashboard configs, or
obsolete plans.

## Pull requests and releases

Explain the user-visible problem, resulting behavior, and checks performed.
Keep changes focused and resolve failing checks and review findings before
merge. Repository settings and workflows define the current required checks and
reviews; do not bypass them or weaken assertions to obtain passing results.

Dependency updates must preserve test execution and refresh `package-lock.json`.
They do not publish releases automatically. Follow
[CI and analysis](docs/development/ci.md) and
[release preparation](docs/development/releasing.md).

By participating, follow the [Code of Conduct](CODE_OF_CONDUCT.md). Contribute
only work you are authorized to publish under the project's [license](LICENSE).
