# Documentation

Start with the [project README](../README.md) for the card overview.
These guides describe the supported implementation in this checkout.

## User guides

- [Installation](guides/installation.md): requirements, HACS, manual setup, and updates.
- [Configuration](guides/configuration.md): card options, visual editor, visibility conditions, and YAML examples.
- [Example gallery](guides/examples.md): screenshots and YAML for six dashboard cards.
- [Compatibility](guides/compatibility.md): tested Home Assistant versions and known limits.
- [Troubleshooting](guides/troubleshooting.md): common failures and safe bug reports.
- [Migration notes](guides/migrations.md): legacy control types and layout option upgrades.

## Technical reference

- [Architecture](reference/architecture.md): Tile adapter boundaries, update filtering, and visibility observers.
- [Security boundaries](reference/security.md): client-side execution, DOM safety, and permission boundaries.

## Development

- [Testing](development/testing.md): local checks, synthetic fixtures, and coverage generation.
- [Release preparation](development/releasing.md): asset publication, versioning, and HACS distribution.
- [CI and analysis](development/ci.md): workflow responsibilities, SonarQube Cloud setup, and required checks.
- [Contributing](../CONTRIBUTING.md) and [contributor guidance](../AGENTS.md).

## Project policies

[Security reporting](../SECURITY.md) · [Code of Conduct](../CODE_OF_CONDUCT.md) ·
[License](../LICENSE) · [Changelog](../CHANGELOG.md)

## Documentation maintenance

Keep this tree limited to current usage and implementation. Update the relevant
guide alongside behavior changes and use code, `hacs.json`, `package.json`, and
workflows as the sources for exact settings. Keep supported migration steps and
compatibility limits explicit. Release history belongs in the changelog; test
results belong in PRs or release notes. Do not add investigation diaries, local
lab setups, personal dashboard YAML, or obsolete plans. Update incoming links
when moving or removing a document.
