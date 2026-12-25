# Architecture

[Documentation index](../README.md)

## Source modules

The project uses strict TypeScript for the card, browser fixtures, regression
tests, and build and coverage tools. The entry point coordinates the modules
below. Modules share custom element names through `src/tags.ts` and have no
runtime imports from the entry point.

| Source under `src/` | Responsibility |
| --- | --- |
| `multi-entity-tile.ts` | Public card registration, native Tile loading, update filtering, observer grouping and renderer lifecycle. |
| `state-colors.ts` | Palette validation, raw value comparisons and CSS color resolution. |
| `editor/state-colors.ts` | Lazy color and rule editor for each displayed state, including Home Assistant condition rules and active-rule indicators. |
| `editor/visibility-loader.ts` | Shared lazy loader for Home Assistant's `hui-card-visibility-editor`. |
| `config.ts` | Saved YAML and editor validation, state value filtering (`hide_unknown` / `hide_unavailable`), configuration comparison, feature placement defaults and column calculation. |
| `import-tile.ts` | Pure native Tile configuration converter (`state_content` → `states`, native `features` → `controls`, layout fidelity, prototype-safe cloning) and JSON fallback parser. |
| `runtime/tile-renderer.ts` | Native Tile subclass, state displays and layout hooks. |
| `runtime/feature.ts` | Feature wrapper, legacy controls and pending service calls. |
| `runtime/preview-conditions.ts` | Session-only bridge coordinating the visual editor's live condition preview toggle with matching preview cards. |
| `visibility/dependencies.ts` | Condition references, location cache and dependency checks. |
| `visibility/observer.ts` | Native conditional mixin, fallback evaluator and media query listeners. |
| `visibility/pool.ts` | Shared per-card and per-editor pool deduplicating `multi-entity-tile-visibility` observers across visibility and color rules. |
| `editor/editor.ts` | Editor lifecycle, row ordering, draft preservation, feature support checks, lazy native Tile import panel, live row hidden indicators, missing-entity warnings and session-only preview toggle. |
| `editor/missing-entities.ts` | Pure inspection helpers collecting card, entry and visibility entity references and checking missing entity existence against `hass.states`. |
| `editor/schema.ts` and `editor/templates.ts` | Form schemas and data, static markup and template element lookup. |
| `localization.ts` | English and Brazilian Portuguese strings and Home Assistant label lookups. |
| `types.ts` | Configuration, editor and Home Assistant frontend contracts. |

`CardConfig` describes validated configurations. Each displayed state has
its own `StateConfig`. Each `ControlConfig` is either a native control with
at least one feature or a legacy control. An omitted type selects `button`,
and `action` requires `perform_action`. The editor keeps incomplete form values
in `FormDraft` and stores the last committed state or control separately.
Both the card and editor validate incoming YAML at runtime. The editor
validates again before emitting `config-changed`.

## Distribution and custom elements

`npm run build` uses esbuild to tree-shake and minify the tracked,
self-contained `multi-entity-tile.js`. Type-only imports disappear from this
artifact, which has no runtime imports or dependencies and retains the HACS
filename and resource URL. Source maps are generated locally for coverage and
are not required by Home Assistant. The card registers five custom elements.

- `multi-entity-tile` (`MultiEntityTile`): public Lovelace card element. Owns
  configuration validation, selective `hass` update filtering, state and control
  visibility observers, grid sizing, and mounting the inner Tile renderer.
- `multi-entity-tile-renderer` (`createTileRenderer`): subclass adapter around
  Home Assistant's `hui-tile-card`. Translates multi-entity sources into a
  native Tile configuration, renders alternate `state-display` lists when
  needed, and adjusts the native feature grid to the configured column count
  (`1`–`4`, or up to three columns below an inline feature by default).
- `multi-entity-tile-feature` (`MultiEntityFeature`): feature wrapper mounted
  by the Tile's `hui-card-features` container. Delegates native features to
  `hui-card-feature` with an explicit `{ entity_id }` context, or renders
  `ha-control-button` for legacy control types.
- `multi-entity-tile-visibility`: hidden observer element used to evaluate
  `visibility` rules for states and controls. Reuses `hui-card`'s condition mixin when
  present, falling back to a self-contained evaluator when unavailable.
- `multi-entity-tile-editor` (`MultiEntityTileEditor`): visual editor using
  Home Assistant's `ha-form`, `ha-sortable`, `hui-card-features-editor`, and
  `hui-card-visibility-editor`. The bundle includes the editor code and
  registers the editor on demand. The first editor creates its static HTML
  templates, and all editor instances clone their contents.

## Update filtering

Home Assistant passes a new `hass` reference on every state change across the
entire instance. `MultiEntityTile`:

1. Tracks the entity IDs used by the mounted Tile (`entity`, `icon_entity`,
   `title_entity`, `more_info_entity`, visible states and visible controls).
   Entities used only by hidden entries can change without updating the Tile.
   States with `hide_unknown` or `hide_unavailable` (when not hidden by a
   `visibility` condition) are evaluated only when their own entity changes,
   producing zero Tile writes while they remain hidden. When an entry becomes
   visible, including in preview, the Tile receives the latest `hass` snapshot.
2. Tracks dependencies separately for each visibility observer, including
   nested conditions, the current entry's entity when implicit, `entity_id`,
   `entity`, `zone`, and entity references in `above` and `below`. Quoted
   decimal thresholds are numeric literals. Groups with `sun` conditions
   also track `sun.sun`.
3. Forwards `hass` to the Tile and each observer when their own tracked
   entity references change. Changes to shared context (`locale`, `language`,
   `localize`, `entities`, `devices`, `areas`, `floors`, `services`, `config`,
   `user`, `connected`, `themes`, `connection`) reach all of them.

The native Lovelace evaluator can resolve entity IDs in `state` and
`state_not` values, including lists and legacy conditions without a
`condition` key. The observer tracks these references separately from the
entity being tested, even when that entity defaults to the current entry.
The frontend delegates core `state` conditions with `entity_id` to the
server through a subscription. The card's fallback evaluator compares
values literally.

Groups with `location` conditions track `person.*`. The native evaluator
also needs the zones selected by `target.entity_id`. Direct targets track
only the named zones by default. Targets selected by area, label, floor or
device can resolve through registries, and `active_zone` matching can depend
on other zones in the person's `in_zones` list. Those groups conservatively
track all `zone.*` states. Cards share a weak cache of person and zone IDs
collected in one pass per `hass.states` snapshot.

## Visibility deduplication and layout updates

States, controls, and conditional `color_rules` with identical condition lists
and entity context share a single `multi-entity-tile-visibility` observer
through `visibility/pool.ts`. Each observer reports changed results for its
subscribers. Changes limited to color conditions update only the affected
`state-display` elements in place via `refreshColors`, without writing `hass`
to the Tile or remounting DOM nodes. The card applies changes synchronously
after forwarding `hass` to the affected observers. Notifications from
external listeners are batched via `queueMicrotask`. A synchronous refresh
also applies any pending results without evaluating conditions again.

The visibility mask stores controls first and states second. Changes limited
to states refresh only the content owned by the adapter in the secondary
slot, keeping the Tile and feature widgets mounted. Lists with conditional
or value-filtered (`hide_unknown` / `hide_unavailable`) states always use this
slot so the adapter can switch between an empty line, a single state and
multiple states without replacing the Tile.

When the visible controls change, the card remounts the Tile so native
feature slots bind to the correct entities. If the grid dimensions change,
the card dispatches `card-updated` so Lovelace Sections recalculates card
height.

## Live preview bridge and editor row indicators

`runtime/preview-conditions.ts` holds an in-memory map of active editors that
have enabled **Preview live conditions**, keyed by editor instance and storing
a cloned `CardConfig` snapshot. Preview cards (`preview = true`) subscribe only
while connected and unsubscribe on disconnect or when leaving preview mode.
When a preview card's configuration matches an active editor snapshot via
`sameConfig`, it evaluates `visibility` conditions and `hide_unknown` /
`hide_unavailable` filters live while keeping the inner Tile `inert`.

Independently of the preview toggle, `MultiEntityTileEditor` mounts hidden
`multi-entity-tile-visibility` observers for rows with `visibility` conditions
(keyed by resolved entity context and condition list) and evaluates
`isStateValueHidden` for value-filtered state rows, forwarding `hass` updates
only when shared context or tracked dependencies change. It also caches
tracked entity references collected by `editor/missing-entities.ts` and
refreshes its non-blocking missing-entity banner, row badges and detail hints
only when configuration, drafts, language, `hass.localize`, or the existence of
a tracked entity in `hass.states` changes. All row observers and bridge
registrations are cleared when the editor disconnects.
