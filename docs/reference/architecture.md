# Architecture

[Documentation index](../README.md)

`src/multi-entity-tile.ts` contains the card implementation, with explicit
configuration and Home Assistant frontend contracts in `src/types.ts`. The
project uses strict TypeScript for application code, browser fixtures, regression
tests, and build/coverage tools. These contracts describe only the frontend
surface used here; they do not replace runtime validation of saved YAML.

`npm run build` bundles the card with esbuild into the tracked,
self-contained `multi-entity-tile.js`. Type-only imports disappear from this
artifact, which has no runtime imports or dependencies and retains the HACS
filename and resource URL. Source maps are generated locally for coverage and
are not required by Home Assistant. The card registers five custom elements:

- `multi-entity-tile` (`MultiEntityTile`): public Lovelace card element. Owns
  configuration validation, selective `hass` update filtering, per-control
  visibility observers, grid sizing, and mounting the inner Tile renderer.
- `multi-entity-tile-renderer` (`createTileRenderer`): subclass adapter around
  Home Assistant's `hui-tile-card`. Translates multi-entity sources into a
  native Tile configuration, renders alternate `state-display` lists when
  needed, and adjusts the native feature grid to up to three columns below an
  inline feature.
- `multi-entity-tile-feature` (`MultiEntityFeature`): feature wrapper mounted
  by the Tile's `hui-card-features` container. Delegates native features to
  `hui-card-feature` with an explicit `{ entity_id }` context, or renders
  `ha-control-button` for legacy control types.
- `multi-entity-tile-visibility`: hidden observer element used to evaluate
  per-control `visibility` rules. Reuses `hui-card`'s condition mixin when
  present, falling back to a self-contained evaluator when unavailable.
- `multi-entity-tile-editor` (`MultiEntityTileEditor`): lazily loaded visual
  editor using Home Assistant's `ha-form`, `ha-sortable`,
  `hui-card-features-editor`, and `hui-card-visibility-editor`.

## Update filtering

Home Assistant passes a new `hass` reference on every state change across the
entire instance. `MultiEntityTile`:

1. Tracks only the declared entity IDs (`entity`, `icon_entity`,
   `title_entity`, `more_info_entity`, `states`, and `controls`) plus entities
   referenced by `visibility` conditions (`entity_id`, `entity`, `zone`,
   entity references in `above` and `below`, `sun.sun` when a `sun` condition
   is present, and `person.*` only when a `location` condition is present).
   Quoted decimal thresholds are numeric literals. Cards with `location`
   conditions share a weakly cached list of person IDs per `hass.states`
   snapshot to detect additions, changes, and removals.
2. Compares shared formatting/context keys (`locale`, `language`, `localize`,
   `entities`, `devices`, `areas`, `floors`, `services`, `config`, `user`,
   `connected`, `themes`, `connection`) and tracked entity references.
3. Forwards `hass` to observers or the inner Tile renderer only when a relevant
   reference changes, keeping existing DOM nodes intact between updates.

## Visibility deduplication and layout updates

Controls that share identical visibility conditions (and current-entity context)
share a single `multi-entity-tile-visibility` observer element. Visibility
changes are batched via `queueMicrotask`; if the resulting visible control mask
changes the card's grid dimensions, the card dispatches `card-updated` so
Lovelace Sections recalculates card height.
