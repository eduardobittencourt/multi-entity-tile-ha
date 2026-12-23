# Contributor guidance

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and
[Development and testing](docs/development/testing.md) for development and
validation commands. Use [docs/README.md](docs/README.md) to find user guides
and technical references. Use English for public code comments, documentation,
and review feedback.

- The TypeScript modules in `src/` use `src/multi-entity-tile.ts` as their
  entry point. See [architecture](docs/reference/architecture.md) for module
  boundaries. The card ships as the generated `multi-entity-tile.js` for Home
  Assistant and HACS (`category: plugin`).
  Run `npm run build` after source changes; never edit the generated file. Keep
  runtime dependencies at zero and TypeScript strict mode enabled.
- Preserve the native Home Assistant Tile rendering and styling through the
  isolated `createTileRenderer` adapter in `src/runtime/tile-renderer.ts`.
  Minimize reliance on internal Tile properties and cover adapter contracts
  with regression tests.
- Preserve backward compatibility for saved YAML configurations, including
  legacy controls (`button`, `toggle`, `action`, `more-info`) and per-control
  `visibility` conditions.
- Keep update filtering strict: unrelated `hass.states` changes must not
  re-render the inner Tile or recreate DOM elements or observers.
- Keep user-supplied values out of `innerHTML` and unsafe sinks; construct
  dynamic nodes with DOM APIs and `textContent`.
- Keep English as the primary UI/error language and maintain `pt-BR`
  localization in `src/localization.ts` whenever user-facing strings change.
- Use synthetic HA component fixtures in `test/` for automated tests; CI must
  not require a live Home Assistant instance. Record live-HA checks separately.
- Run `npm run check` and `npm test` (or `npm run test:coverage`) and fix
  underlying failures without weakening assertions or bypassing CI requirements.

## Documentation maintenance

- Keep the root README focused on public Home Assistant use: features,
  requirements, installation, configuration, compatibility limits, support,
  contribution links, and licensing. Follow the shared section order and
  preserve actual capabilities and HACS routes.
- Keep release announcements and version-specific history in `CHANGELOG.md`.
  Keep supported upgrade procedures in `docs/guides/`. Report test results in
  PRs or release notes; do not keep investigation diaries, local lab setups,
  personal entity configs, or obsolete plans in `docs/`. Minimum supported HA
  versions and current limits belong in the README.
- Use the common `docs/` layout: `guides/` for users, `reference/` for current
  architecture and security, and `development/` for testing, CI, and releases.
  Use `docs/README.md` as the documentation map. Link to the authoritative guide
  rather than duplicating detailed configuration or developer commands.
- Keep `AGENTS.md` limited to contributor navigation and implementation
  guardrails. Keep local deployment notes, credentials, and work-session
  diaries out of public documentation.
- Update incoming links when moving material and distinguish live-HA evidence
  from synthetic tests.
