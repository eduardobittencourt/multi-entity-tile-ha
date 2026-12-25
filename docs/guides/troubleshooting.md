# Troubleshooting

[Documentation index](../README.md)

## Card does not appear or shows "Custom element doesn't exist"

1. Confirm the resource is registered under **Settings → Dashboards → ⋮ →
   Resources** as a **JavaScript Module**, or in your YAML resources with
   `type: module`.
2. Confirm the path matches your installation method:
   - Marketplace: `/local/community/multi-entity-tile-ha/multi-entity-tile.js`
     with a version query parameter.
   - Migrated HACS installation: `/hacsfiles/multi-entity-tile-ha/multi-entity-tile.js`
   - Manual: `/local/multi-entity-tile.js`
3. Perform a hard reload in the browser or clear frontend cache in the Home
   Assistant Companion App.

## "Could not load Home Assistant's Tile card"

This message appears if Home Assistant's `hui-tile-card` custom element could
not be loaded via `window.loadCardHelpers()`. Reload the dashboard and check
the browser developer console for frontend errors or incompatible Home Assistant
versions.

## Control changes are not saved after switching an entity

When you change the entity of a native control group in the visual editor, the
editor checks feature compatibility against the new entity:

- Remove any incompatible features listed in the warning message.
- If the feature list becomes empty, add at least one feature supported by the
  new entity.
- Until the replacement is valid, the previously saved control stays active on
  the card so your dashboard does not break mid-edit.

## Visual editor warns about a missing entity

When a referenced entity has been renamed, disabled, or removed from Home
Assistant, the visual editor displays a non-blocking warning banner at the top
of the form, marks affected state and control rows with a **Missing entity**
badge, and lists the missing entity IDs in the entry detail view. This covers
`entity`, `icon_entity`, `title_entity`, `more_info_entity`, states, controls,
and explicit entity references inside `visibility` and `color_rules` conditions
(values in `state` or `state_not` comparisons are not inspected to avoid false
positives on literal state strings, so missing comparison entities there do not
trigger warnings).

- You can still edit, reorder, duplicate, or save the card while entities are
  missing (for example, when an integration is temporarily unloaded).
- To clear the warning, update the affected entity picker or `visibility`
  condition to an existing entity, or restore the integration providing it.

## Conditional or filtered state or control stays visible while editing

Dashboard edit preview (`preview = true`) keeps conditional states and controls
(including states hidden by `hide_unknown` or `hide_unavailable`) visible by
default so you can inspect and configure them. Turn on **Preview live
conditions** in the visual editor to test live `visibility` and state filtering
in the preview without changing YAML (the toggle resets automatically when the
editor closes), or exit edit mode to observe live behavior on the dashboard.

## Reporting issues safely

Before opening a bug report, remove private hostnames, access tokens, and
personal entity names. Use synthetic entity IDs (for example `light.desk` or
`sensor.progress`) in the YAML reproduction.
