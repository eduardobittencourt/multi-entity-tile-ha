# Security boundaries

[Documentation index](../README.md)

## Execution and network boundary

- `multi-entity-tile.js` runs strictly in the user's browser inside Home
  Assistant's authenticated Lovelace frontend.
- It makes no external HTTP/WebSocket connections, loads no remote scripts or
  CDNs, and stores no credentials or tokens.
- Service calls for native features and legacy controls use Home Assistant's
  authenticated `hass.callService` API and honor Home Assistant user
  permissions.

## Input validation and DOM safety

- Card and control configurations are validated before rendering or emitting
  `config-changed` (`validateConfig`, `validateControl`,
  `validateFeatureSupport`), enforcing entity ID format, feature type syntax,
  and object/array shapes.
- User-supplied labels, entity names, attributes, and error messages are
  assigned through DOM APIs (`textContent`, element properties, and attributes)
  rather than interpolated into `innerHTML`.
- Static HTML templates (`editorTemplate`, `entryTemplate`) contain only
  constant markup with no dynamic interpolation.

## Reporting vulnerabilities

Follow [SECURITY.md](../../SECURITY.md) to report suspected vulnerabilities
privately.
