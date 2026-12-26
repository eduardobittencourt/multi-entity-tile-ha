# Changelog

## 0.3.0 — 2026-12-26

- Add per-state colors (`states[].color`) and ordered conditional color rules
  (`states[].color_rules`) supporting value comparisons (`eq`, `ne`,
  `contains`, `below`, `above`, `gte`, `lte`, `between`) and native Home
  Assistant `conditions`, with visual editor configuration and an active-rule
  indicator.
- Add native Home Assistant `visibility` conditions and optional
  `hide_unknown` / `hide_unavailable` filters on individual displayed states,
  preserving native timestamp alias normalization (`last-changed`,
  `last-updated`).
- Add configurable control columns (`features_columns`, `1`–`4` or automatic
  by default) across `inline`, `bottom`, and `vertical` layouts, shrinking to
  the visible control count when fewer controls are shown and stretching legacy
  button controls to full column width.
- Add visual editor workflow improvements: import native Home Assistant Tile
  YAML (**Import from native Tile**), duplicate states and controls in one
  click, toggle session-only **Preview live conditions** with hidden-row
  indicators, and show non-blocking missing-entity warnings across card
  targets, displayed states, controls, visibility conditions, and color rules.
- Guard alternate `<state-display>` elements when a referenced entity is
  absent so missing entities do not throw during live Home Assistant
  rendering, and harden control visibility tracking when `person` entities
  disappear.
- Migrate the card, tests, and tooling to modular strict TypeScript (with
  `noUncheckedIndexedAccess`), ship a minified and tree-shaken bundle with
  stricter dependency-based `hass` update filtering and `npm run size` /
  `npm run benchmark` checks, and add the official project icon and
  performance benchmarks to `README.md`.

## 0.2.0 — 2026-12-21

- Add an **Interactions** panel in the visual editor with native `ui_action`
  pickers (`tap_action`, `icon_tap_action`, and optional hold/double-tap
  actions) and preserve `more_info_entity` on explicit `more-info` card
  actions.
- Replace the generic states object input with a dedicated **Displayed states**
  panel (above **Interactions**) supporting entity-scoped attribute picking,
  drag-and-drop and keyboard reordering, and expose `time_format` in
  **Content**.
- Delegate standard editor labels, layout options, and helper descriptions to
  Home Assistant's `hass.localize` across all supported locales, keeping `en`
  and `pt-BR` fallbacks.
- Track `sun.sun` and `zone` entities in selective `hass` filtering for `sun`
  and `zone` visibility conditions.

## 0.1.2 — 2026-12-21

- Keep visible controls bound to their configured entities when a conditional
  control is hidden or shown.
- Keep a legacy action button disabled across visibility changes while its
  action is still running.
- Add an annotated card screenshot and a gallery with six YAML examples.

## 0.1.1 — 2026-11-29

- Align the visual editor with the native Tile editor, including layout
  settings and a dedicated detail view for each control group.
- Allow control groups below the Tile header even when the first native
  feature is displayed inline.
- Preserve saved visibility conditions if the native condition editor
  fails to load.

## 0.1.0 — 2026-11-29

- Initial open-source release of Multi-Entity Tile (`custom:multi-entity-tile`).
- Independent entity sources for icon, title, more-info target, multiple
  displayed states, and native Tile features from any entity.
- Visual editor with entity pickers, native feature pickers, drag-and-drop and
  keyboard reordering, draft preservation on incompatible entity swaps, and
  per-control native Home Assistant visibility conditions.
- English primary UI and error messages with dynamic `pt-BR` localization.
- Selective `hass` update filtering and deduplicated visibility observers.
- Legacy control compatibility (`button`, `toggle`, `action`, `more-info`).
