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
- `multi-entity-tile-editor` (`MultiEntityTileEditor`): visual editor using
  Home Assistant's `ha-form`, `ha-sortable`, `hui-card-features-editor`, and
  `hui-card-visibility-editor`. The same module includes the editor code, but
  registers the editor on demand. The first editor creates its static HTML
  templates, and all editor instances clone their contents.

## Update filtering

Home Assistant passes a new `hass` reference on every state change across the
entire instance. `MultiEntityTile`:

1. Tracks the entity IDs used by the mounted Tile (`entity`, `icon_entity`,
   `title_entity`, `more_info_entity`, `states`, and visible controls). An
   entity used only by a hidden control can change without updating the Tile.
   When the control becomes visible, including in preview, the new Tile gets
   the latest `hass` snapshot.
2. Tracks dependencies separately for each visibility observer, including
   nested conditions, the current control entity when implicit, `entity_id`,
   `entity`, `zone`, and entity references in `above` and `below`. Quoted
   decimal thresholds are numeric literals. Only groups with `sun` or
   `location` conditions implicitly track `sun.sun` or `person.*`,
   respectively. Cards share a weakly cached list of person IDs per
   `hass.states` snapshot to detect additions, changes, and removals.
3. Forwards `hass` to the Tile and each observer when their own tracked
   entity references change. Changes to shared context (`locale`, `language`,
   `localize`, `entities`, `devices`, `areas`, `floors`, `services`, `config`,
   `user`, `connected`, `themes`, `connection`) reach all of them.

## Visibility deduplication and layout updates

Controls with identical visibility conditions and current-entity context
share a single `multi-entity-tile-visibility` observer. Each observer reports
changed results for its controls. The card applies changes synchronously
after forwarding `hass` to the affected observers. Notifications from
external listeners are batched via `queueMicrotask`. A synchronous refresh
also applies any pending results without evaluating conditions again.

When the visible controls change, the card remounts the Tile so native
feature slots bind to the correct entities. If the grid dimensions change,
the card dispatches `card-updated` so Lovelace Sections recalculates card
height.
