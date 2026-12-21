# Changelog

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
