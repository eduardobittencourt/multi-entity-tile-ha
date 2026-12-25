# Compatibility

[Documentation index](../README.md)

## Home Assistant versions

| Version | Status | Notes |
| --- | --- | --- |
| **2026.11.3** | Verified | Verified against live Home Assistant frontend APIs (`hui-tile-card`, `hui-card-features-editor`, `hui-card-visibility-editor`, `hui-card`). |
| Earlier versions | Untested | Earlier versions may lack `hui-card-visibility-editor` or use different internal Tile layout methods. |

## Localization

- **Primary language:** English (`en`), used by default for the card picker
  metadata, visual editor labels, and validation errors.
- **Localized:** Brazilian Portuguese (`pt-BR` / `pt`), selected automatically
  from `hass.locale.language` or `hass.language`.
- Standard Tile editor labels and helper descriptions (such as Content,
  Interactions, Icon, Color, layout options, and actions) delegate to
  Home Assistant's `hass.localize`, automatically following the user's
  Home Assistant language across all supported locales, with `en` / `pt-BR`
  fallbacks for card-specific strings.
- Native Tile feature names and condition editor strings follow Home Assistant's
  own frontend translations.

## Known limits

- The card extends `hui-tile-card` and wraps `_featureLayout` and
  `_featureRows` to support configurable multi-column rows (including the
  default three-column layout below an inline feature). If a future Home
  Assistant release renames or removes those internal methods, custom column
  layouts fall back to native Tile behavior until updated.
- When `hui-card`'s internal condition mixin is unavailable (for example in
  minimal test harnesses or changed frontend builds), state and control visibility
  falls back to an evaluator supporting `state`, `numeric_state`, `user`,
  `screen`, `and`, `or`, and `not`. In this mode, each entry stays hidden
  until the evaluator can confirm its visibility. Unsupported conditions,
  missing entities, and unavailable numeric inputs produce an unknown result.
  Negating an unknown result still leaves it unknown. An `or` group with a
  matching condition is true even if another condition is unknown, and an
  `and` group with a failing condition is false. Editor preview shows all
  individual states and control groups by default; enabling **Preview live
  conditions** evaluates `visibility`, `hide_unknown`, and `hide_unavailable`
  for the current editor session without modifying saved YAML.
- Browser and Companion App caching can keep an older module loaded after an
  upgrade until the frontend is reloaded.
