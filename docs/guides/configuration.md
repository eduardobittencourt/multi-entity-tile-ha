# Configuration

[Documentation index](../README.md)

## Top-level options

| Field | Behavior |
| --- | --- |
| `entity` | **Required.** Primary entity. Used as fallback whenever an optional source is omitted. |
| `icon_entity`, `icon` | Dynamic entity driving the icon and optional explicit icon override. Tapping the icon follows the native Tile action (for example toggling a light) or `icon_tap_action`. |
| `title_entity`, `name` | Entity driving the card title and optional native Tile `name` configuration. |
| `more_info_entity` | Entity opened when a card action uses `more-info` without an explicit `entity` (and default card tap target). |
| `states` | Ordered list of state entries (`entity`, optional `attribute`, `label`, [`color` and `color_rules`](#state-colors), `hide_unknown`, `hide_unavailable`, and `visibility`). Managed in the **Displayed states** panel with entity-scoped attribute picking, duplication, and drag/keyboard reordering. Defaults to the primary entity state. An empty list (`[]`) hides the state line. |
| `controls` | Ordered list of control groups. Native groups use `type: native`, `entity`, native Tile `features`, and optional `visibility` conditions. |
| `color` | Native Tile color selector. Defaults to the state color of the icon entity. |
| `show_entity_picture` | Displays the icon entity picture instead of the icon. |
| `hide_state` | Hides the secondary state line. |
| `time_format` | Native Home Assistant time format selector for timestamp/date states and `last_changed` / `last_updated`. |
| `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action`, `icon_hold_action`, `icon_double_tap_action` | Native Home Assistant interaction actions, configurable in the **Interactions** panel. |
| `vertical` | Switches the Tile card to vertical layout and places all features below the header. |
| `features_position` | Native Tile option (`inline` or `bottom`). Defaults to `inline` when `controls` are configured and `vertical` is false. |
| `features_columns` | Optional integer `1`–`4` setting the maximum number of control columns per row below the header (applies in `inline`, `bottom`, and `vertical` layouts, shrinking to the visible count when fewer controls are shown). When omitted (**Automatic**), uses up to 3 columns below the header in `inline` mode and 1 column in `bottom` and `vertical` layouts. |

Additional native Tile options (such as card-level `features`) are passed
through to the underlying Tile card.

## Importing from a native Tile card

To start from an existing Home Assistant Tile card, expand **Import from native
Tile** at the bottom of the visual editor, paste the native Tile YAML (or JSON
when Home Assistant's YAML editor is unavailable), and select **Import**.

- `type: tile` (or an omitted `type`) is converted to `type: custom:multi-entity-tile`.
- `state_content` (a string or list of strings) is converted into `states[]`
  entries bound to the card's `entity` (`{ entity, attribute }`, preserving an
  explicit `"state"` selection over the native Tile's default display).
- Native `features[]` are moved into a single `controls[]` group
  (`type: native`) for `entity`. When `features_position` is omitted and
  `vertical` is not enabled, `features_position: bottom` is added to preserve
  the native Tile card's default stacked feature placement. Lists containing a
  non-native feature (such as `custom:...`) stay in top-level `features` in
  their original order.
- Other native Tile options (`name`, `icon`, `color`, `show_entity_picture`,
  `hide_state`, `time_format`, `vertical`, actions, `grid_options`,
  `visibility`, `card_mod`, etc.) are preserved.
- Importing replaces the card's current settings in the editor preview until
  you save or cancel in Home Assistant; invalid input shows an error and leaves
  the current configuration unchanged.

## State colors

Open a displayed state and expand **State colors**. Choose a default color or
leave it empty to inherit the theme. Add rules in priority order. Drag the
handle or focus it and press **Up** or **Down** to reorder. Only the first
matching rule colors the value and unit, and the editor marks the currently
matching rule as **Active rule**. Labels, separators and the Tile icon keep
their own colors. Preview always evaluates colors, even when it shows hidden
entries. Incomplete edits keep the last valid state on the card.

```yaml
type: custom:multi-entity-tile
entity: sensor.car_battery
states:
  - entity: sensor.car_battery
    label: Battery
    color: success
    color_rules:
      - conditions:
          - condition: state
            entity_id: binary_sensor.car_charging
            state: "on"
        color: blue
      - eq: unavailable
        color: grey
      - below: 20
        color: red
      - between: [20, 50]
        color: amber
```

Each rule takes either one value comparison or a Home Assistant `conditions`
list, plus a color (value comparisons and `conditions` cannot be mixed in the
same rule). Value comparisons inspect the raw state, selected attribute or
timestamp before localization and unit formatting. A missing attribute falls
back to the entity state. A missing entity uses the default color. The options
are

- `conditions`: a non-empty list of Home Assistant visibility conditions
  (`state`, `numeric_state`, `user`, `screen`, `time`, `location`, `template`,
  `sun`, `zone`, `device`, `and`, `or`, `not`), edited with Home Assistant's
  native condition editor. All conditions in the rule must match; indeterminate
  fallback results skip the rule and continue to the next one. Identical
  condition lists share observers with state and control `visibility`.

- `below`, `above`, `lte` (at most), `gte` (at least) and `between: [min, max]`
  (inclusive). Use numbers for thresholds. Blank, nonnumeric and nonfinite
  values never satisfy numeric comparisons.
- `eq` and `ne` for equality and inequality. New editor rules use exact text
  comparisons, including `unknown` and `unavailable`. The editor preserves
  numeric YAML operands as numbers when edited. For example, `eq: 20`
  matches both `20` and `20.0`, while `eq: "020"` matches only `020`.
  Clearing a numeric operand or entering invalid text keeps the change
  in the draft until you enter a valid number.
- `contains` for a case-sensitive substring.

Use a quoted `"#RGB"` or `"#RRGGBB"` code, theme names `primary`, `secondary`,
`accent`, `success`, `warning`, `error`, `info`, or the palette names `red`,
`pink`, `purple`, `deep-purple`, `indigo`, `blue`, `light-blue`, `cyan`, `teal`,
`green`, `light-green`, `lime`, `yellow`, `amber`, `orange`, `deep-orange`,
`brown`, `grey`, `blue-grey`, `black` and `white`.

## Native controls and layout

Expand **Controls** in the visual editor and select **Add control**. Choose
the target entity, then use **Add feature** to pick a Tile feature it supports.
Each control group can contain multiple features for the same entity. Use the
pencil icon to reopen a group's entity, features, and visibility settings, or
the copy icon on any state or control row to duplicate it directly below the
original and open the copy for editing.

- Drag a control group by its handle to reorder it, or focus the handle and
  press the **Up** / **Down** arrow keys.
- With **Features position** set to **Inline**, the first visible feature sits
  beside the header and the remaining features render below. **Bottom** places
  all features below the header, and the vertical layout always uses this
  placement.
- Use **Control columns** (`features_columns`) to choose **Automatic** (default)
  or `1`–`4` columns per row for controls below the header in any layout
  (`inline`, `bottom`, or `vertical`). Automatic uses up to 3 columns below the
  header in **Inline** mode and 1 column in **Bottom** and vertical layouts.
  When fewer visible controls exist than the configured column count, the grid
  shrinks to the visible count so controls span the full width. Native Tile
  grid behavior applies to partially filled final rows.
- When swapping a control to an entity that does not support one or more
  configured features, the editor keeps the previously published control active
  until you remove the incompatible features and have at least one valid feature.
- When any referenced entity (`entity`, `icon_entity`, `title_entity`,
  `more_info_entity`, states, controls, `visibility` conditions, or
  `color_rules` conditions) is absent from Home Assistant's current state list,
  the visual editor displays a non-blocking warning banner listing the missing
  entity IDs, highlights affected state and control rows with a **Missing
  entity** badge, and shows the row's missing entity IDs in its detail view
  without blocking editing or saving. Native `visibility` or `color_rules`
  conditions that compare against another entity through `state` or `state_not`
  values are intentionally not inspected (to avoid false positives on literal
  state strings), so missing comparison entities there do not produce warnings.

## Visibility for states and controls

Use the pencil icon in **Displayed states** or **Controls** and expand
**Visibility**. Each entry has its own conditions, powered by Home Assistant's
native condition editor (`state`, `numeric_state`, `user`, `screen`, `time`,
`location`, `template`, `sun`, `zone`, `device`, `and`, `or`, `not`).

- All conditions in an entry's `visibility` list must match. An omitted or empty
  list leaves the entry visible. A `state` or `numeric_state` condition without
  an explicit entity uses the entry's own entity.
- Visible states keep their configured order. When every state is hidden,
  the state line disappears. The card only uses its default state when the
  `states` option is omitted.
- Hidden controls are removed from the Tile layout and the card recalculates its
  grid height automatically.
- Dashboard edit preview shows all configured states and controls by default
  so you can inspect and configure them. In the visual editor, each currently
  hidden state or control row displays a **Hidden now** badge, and a temporary
  **Preview live conditions** toggle appears whenever the card has `visibility`
  conditions or `hide_unknown` / `hide_unavailable` filters so you can preview
  live filtering without changing YAML. The preview stays non-interactive while
  editing, and the card-level `hide_state` option still takes precedence over
  all state entries.
- If Home Assistant's native condition evaluator is unavailable, the card
  hides states and controls whose visibility it cannot determine. See the
  [fallback limits](compatibility.md#known-limits).

### Hiding `unknown` and `unavailable` states

Each entry in `states` supports two independent boolean options (also available
as toggles in **Displayed states → Edit state**):

- `hide_unknown`: hides the state entry when its displayed value is `"unknown"`.
- `hide_unavailable`: hides the state entry when its displayed value is
  `"unavailable"`.

Both options default to `false` so existing cards keep showing `unknown` and
`unavailable` values unless opted in.

Filtering evaluates the entry's **displayed value**:

- Without `attribute` (or with `attribute: state`), the entity's `state` is
  checked.
- With `attribute` set to `last_changed` (`last-changed`) or `last_updated`
  (`last-updated`), the timestamp property on the state object (then
  `attributes[attribute]`, then `state`) is checked, so a valid timestamp stays
  visible even if the entity's `state` is `unavailable`.
- With any other `attribute`, a present attribute value (including `0`, `false`,
  or `""`) is evaluated directly and preserved even if `state` is `unknown` or
  `unavailable`. If the attribute is absent (`null` or `undefined`), filtering
  falls back to `state` so entries whose attributes disappear when an entity
  goes `unavailable` or `unknown` are still hidden.

## Examples

See the [example gallery](examples.md) for screenshots and copyable YAML
for six more cards.

### Standing desk with lock-gated memory presets

```yaml
type: custom:multi-entity-tile
entity: cover.standing_desk
icon_entity: cover.standing_desk
title_entity: cover.standing_desk
name:
  type: device
color: purple
states:
  - entity: sensor.standing_desk_height
controls:
  - type: native
    entity: lock.standing_desk_child_lock
    features:
      - type: lock-commands
  - type: native
    entity: button.standing_desk_memory_1
    features:
      - type: button
        action_name: "1"
    visibility:
      - condition: state
        entity_id: lock.standing_desk_child_lock
        state: unlocked
  - type: native
    entity: button.standing_desk_memory_2
    features:
      - type: button
        action_name: "2"
    visibility:
      - condition: state
        entity_id: lock.standing_desk_child_lock
        state: unlocked
  - type: native
    entity: button.standing_desk_memory_3
    features:
      - type: button
        action_name: "3"
    visibility:
      - condition: state
        entity_id: lock.standing_desk_child_lock
        state: unlocked
```

### Washer-dryer with progress, cycle selector, and start button

```yaml
type: custom:multi-entity-tile
entity: sensor.washer_progress
name: Washer & Dryer
icon: mdi:washing-machine
features_position: bottom
states:
  - entity: sensor.washer_progress
  - entity: sensor.washer_progress_percent
    visibility:
      - condition: state
        entity_id: sensor.washer_progress
        state: running
controls:
  - type: native
    entity: select.washer_cycle
    features:
      - type: select-options
        style: dropdown
  - type: native
    entity: input_boolean.washer_extra_spin
    features:
      - type: toggle
  - type: native
    entity: button.washer_start
    features:
      - type: button
        action_name: Start
```
