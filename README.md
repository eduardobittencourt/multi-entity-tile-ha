<p align="center">
  <img src="docs/assets/icon.png" alt="Multi-Entity Tile icon" width="128" height="128">
</p>

<h1 align="center">Multi-Entity Tile for Home Assistant</h1>

<p align="center">A Lovelace Tile card with independent entity sources for the icon, title, states, and native Tile features, including visibility conditions for individual states and controls.</p>

[![Validate](https://github.com/eduardobittencourt/multi-entity-tile-ha/actions/workflows/validate.yml/badge.svg)](https://github.com/eduardobittencourt/multi-entity-tile-ha/actions/workflows/validate.yml)
[![Marketplace default catalog](https://img.shields.io/badge/Marketplace-Default%20catalog-41BDF5.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=eduardobittencourt&repository=multi-entity-tile-ha&category=plugin)
[![License MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

[Documentation](docs/README.md) · [Releases](https://github.com/eduardobittencourt/multi-entity-tile-ha/releases) · [Changelog](CHANGELOG.md)

## Features

- Independent entity sources for the icon (`icon_entity`), title
  (`title_entity`), more-info target (`more_info_entity`), displayed states
  (`states`), and each control group (`controls`).
- Renders through Home Assistant's native `hui-tile-card`, preserving native
  sizing, spacing, typography, icons, and state colors.
- [State colors](docs/guides/configuration.md#state-colors) with a default color
  and ordered rules per displayed value or Home Assistant visibility conditions.
- Supports native Tile card features from any entity, with configurable control
  columns (`features_columns`, 1–4 or automatic by default).
- Visibility for each state and control group using Home Assistant's
  native condition editor (`state`, `numeric_state`, `user`, `screen`, `time`,
  `location`, `template`, `sun`, `zone`, `device`, `and`, `or`, `not`), plus
  optional per-state `hide_unknown` and `hide_unavailable` filters. The card
  adjusts its height as controls appear and disappear.
- Visual editor with entity pickers, native feature configuration, native Tile
  YAML import, entry duplication, drag-and-drop and keyboard reordering, live
  hidden-entry indicators, non-blocking missing-entity warnings, session-only
  live condition preview, and English (`en`) / Brazilian Portuguese (`pt-BR`)
  localization.
- Zero runtime dependencies: install a single prebuilt JavaScript module with
  selective `hass` update filtering.

![Anatomy of a Multi-Entity Tile in Home Assistant, showing the separate sources for the icon, title, state line, and controls](docs/assets/multi-entity-tile-anatomy.png)

## Requirements

- **Home Assistant 2026.11.3 or newer.**
- A Lovelace dashboard using Home Assistant's built-in Tile card and frontend
  card features.

## Installation

Available in the default **Home Assistant Marketplace** (HACS) catalog.

1. Open **Settings → Marketplace**, search for **Multi-Entity Tile**, and
   install the latest release.
2. If you manage dashboard resources in YAML, add the module URL shown in
   the install dialog. If Home Assistant prompts you to restart, complete
   that repair. Otherwise, after editing YAML resources, select **Reload
   resources** from the dashboard menu. Then reload your browser.
3. Add **Multi-Entity Tile** in the dashboard card picker or use
   `type: custom:multi-entity-tile` in YAML.

If you prefer a direct link—or need to add the repository manually as a custom
**Dashboard** repository fallback—use the button below:

[![Open in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=eduardobittencourt&repository=multi-entity-tile-ha&category=plugin)

See [installation](docs/guides/installation.md) for manual `/config/www/` setup
and [migration notes](docs/guides/migrations.md) for legacy control configs.

## Configuration

Use the visual editor or configure the card directly in YAML:

```yaml
type: custom:multi-entity-tile
entity: light.living_room
icon_entity: light.floor_lamp
title_entity: light.living_room_group
states:
  - entity: light.living_room
    attribute: brightness
    visibility:
      - condition: state
        entity_id: light.living_room
        state: "on"
  - entity: sensor.living_room_power
    hide_unavailable: true
controls:
  - type: native
    entity: switch.accent_lights
    features:
      - type: toggle
  - type: native
    entity: light.living_room
    features:
      - type: light-brightness
    visibility:
      - condition: state
        entity_id: light.living_room
        state: "on"
```

See the [configuration guide](docs/guides/configuration.md) for all fields,
layout rules and visibility conditions. The [example gallery](docs/guides/examples.md)
includes screenshots and YAML for a robot vacuum, washer-dryer, 3D printer,
electric car, solar and battery setup, and air purifier.

## Performance

Multi-Entity Tile is designed to stay close to Home Assistant's built-in Tile
card even on large dashboards:

- **Small zero-dependency bundle:** Ships as a single prebuilt JavaScript
  module (~24 KB gzipped / ~83 KB minified; measure locally with `npm run size`).
- **Strict `hass` update filtering:** Tracks each card's referenced entities
  and skips forwarding unrelated `hass.states` updates to the inner Tile and
  controls.
- **Deduplicated condition observers:** Reuses one native observer per unique
  `visibility` or `color_rules` condition set within a card instead of
  evaluating duplicate watchers per entry.
- **In-place state styling:** Updates state colors directly on the rendered
  state elements without remounting the Tile, Jinja templates, or `card-mod`.

### Live Home Assistant benchmark (100 cards)

Measured against a live **Home Assistant 2026.12.3** instance in headless
Chromium (`1440×1000`, 5 interleaved runs per dashboard, 15 runs total, 0 page
errors). Each dashboard rendered 100 cards across 10 sections (25 lights, 25
switches, 35 numeric sensors, 15 binary sensors). Values below are per-metric
medians and depend on host hardware, browser, and entity count:

| Metric | Native Tile (100 cards) | Multi-Entity Tile — 1:1 parity | Multi-Entity Tile — rich mode\* |
| --- | ---: | ---: | ---: |
| Load to 100 cards painted | 1,166 ms | 1,166 ms (0 ms) | 1,364 ms (+198 ms) |
| Main-thread JS (`ScriptDuration`) | 218 ms | 228 ms (+10 ms) | 278 ms (+60 ms) |
| Layout / Recalc Style | 60 / 67 ms | 63 / 68 ms | 90 / 101 ms |
| Total Blocking Time (TBT) | 295 ms | 303 ms (+8 ms) | 484 ms (+189 ms) |
| Post-GC JS heap | 20.97 MB | 21.18 MB (+0.21 MB) | 22.80 MB (+1.83 MB) |
| DOM + Shadow DOM nodes | 20,606 | 21,006 (+400) | 28,313 (+7,707) |
| 200 unrelated `hass` updates | 94.6 ms | 101.9 ms | 108.8 ms |
| 200 displayed-entity `hass` updates | 83.4 ms | 83.4 ms | 83.3 ms |

\* *Rich mode configures each of the 100 cards with a separate `icon_entity`,
2 `states` entries (`hide_unknown` / `hide_unavailable`, value rules, and Home
Assistant `conditions` color rules), 3 `controls` entries (2 conditional), and
multi-column `features_columns` — 200 states, 300 controls, and 300 condition
groups on a single view.*

### Deterministic synthetic benchmark (CI)

Separately from live dashboard latency, `npm run benchmark` runs a
deterministic headless Chromium check against the minified bundle with 8
visibility groups and 1,000 `hass` snapshots per scenario:

- Unrelated entity updates: **0** Tile writes, **0** condition evaluations
- Hidden control updates: **0** Tile writes, **0** condition evaluations
- Condition-only updates (unchanged result): **0** Tile writes (only the affected group evaluates)
- Primary entity updates: **1,000** Tile writes, **0** condition evaluations

See [development and testing](docs/development/testing.md#bundle-size-and-update-counts)
for how to run `npm run size` and `npm run benchmark`.

## Compatibility and limitations

- Verified against **Home Assistant 2026.11.3** frontend APIs. See the
  [compatibility guide](docs/guides/compatibility.md) for details.
- The card extends Home Assistant's internal `hui-tile-card` element and
  reuses `hui-card-features-editor` and `hui-card-visibility-editor`. Future
  Home Assistant frontend refactors to internal Tile layout hooks
  (`_featureLayout`, `_featureRows`) may require an update.
- Legacy control types (`button`, `toggle`, `action`, `more-info`) remain
  supported for existing cards, while new controls created in the visual editor
  use native Tile features.
- Editor preview shows all configured states and controls by default so you can
  inspect and edit them; enable the session-only **Preview live conditions**
  toggle in the visual editor to evaluate `visibility` conditions and
  `hide_unknown` / `hide_unavailable` filters in preview without modifying
  YAML. The card-level `hide_state` setting still hides the state line.

## Support and security

Start with [troubleshooting](docs/guides/troubleshooting.md) and use the
repository's issue forms for reproducible reports. Remove personal entity
identifiers, private URLs, and access tokens before sharing YAML or logs.

The card runs strictly inside the Home Assistant frontend using the existing
authenticated session and makes no external network requests. Report
vulnerabilities privately through [SECURITY.md](SECURITY.md).

## Contributing

Bug reports, documentation improvements, localization updates, and code
contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md),
[development](docs/development/testing.md), and the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Support

If this project has been useful to you, consider
[sponsoring my open-source work](https://github.com/sponsors/eduardobittencourt).
Your support helps me keep building and maintaining these projects.

## License and attribution

Original code is [MIT licensed](LICENSE). This independent community project is
not affiliated with or endorsed by Home Assistant or Nabu Casa.
