# Migration notes

[Documentation index](../README.md)

## Legacy control types

Existing cards configured with legacy control types (`button`, `toggle`,
`action`, and `more-info`) continue to work and remain editable in the visual
editor. New controls created through the editor use `type: native` with Home
Assistant's built-in Tile card features.

To migrate a legacy control to a native feature:

1. Open the card in the visual editor.
2. Add a native control group for the same entity and choose the matching native
   feature (for example `button`, `toggle`, or `lock-commands`).
3. Remove the legacy control entry and save.

## Removed `row` property

Earlier configurations could include a `row` hint on controls. Controls now
always follow list order, and `row` is ignored and stripped automatically when
controls are edited.
