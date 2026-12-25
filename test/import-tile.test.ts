import assert from "node:assert/strict";
import { test } from "node:test";
import { convertNativeTileConfig, parseTileImportText } from "../src/import-tile.ts";

test("convertNativeTileConfig preserves native Tile options and sets custom card type", () => {
  const input = {
    type: "tile",
    entity: "light.living_room",
    name: { type: "device" },
    icon: "mdi:ceiling-light",
    color: "amber",
    show_entity_picture: true,
    hide_state: false,
    time_format: "24",
    vertical: false,
    features_position: "inline",
    tap_action: { action: "toggle" },
    hold_action: { action: "more-info" },
    double_tap_action: { action: "none" },
    icon_tap_action: { action: "more-info" },
    icon_hold_action: { action: "none" },
    icon_double_tap_action: { action: "toggle" },
    grid_options: { columns: 6, rows: 2 },
    visibility: [{ condition: "state", entity: "input_boolean.home", state: "on" }],
    card_mod: { style: "ha-card { color: red; }" },
  };
  const snapshot = structuredClone(input);

  const converted = convertNativeTileConfig(input, "en");

  assert.deepEqual(input, snapshot);
  assert.deepEqual(converted, {
    ...snapshot,
    type: "custom:multi-entity-tile",
  });
  assert.notEqual(converted.tap_action, input.tap_action);
  assert.notEqual(converted.grid_options, input.grid_options);
});

test("convertNativeTileConfig allows omitted type and null-prototype objects", () => {
  const withoutType = convertNativeTileConfig({ entity: "sensor.temperature" }, "en");
  assert.deepEqual(withoutType, {
    type: "custom:multi-entity-tile",
    entity: "sensor.temperature",
  });

  const nullProto = Object.assign(Object.create(null) as Record<string, unknown>, {
    entity: "light.desk",
    name: "Desk",
  });
  assert.deepEqual(convertNativeTileConfig(nullProto, "en"), {
    type: "custom:multi-entity-tile",
    entity: "light.desk",
    name: "Desk",
  });
});

test("convertNativeTileConfig converts string and array state_content into states and removes state_content", () => {
  const fromState = convertNativeTileConfig({
    type: "tile",
    entity: "light.desk",
    state_content: "state",
  });
  assert.deepEqual(fromState.states, [{ entity: "light.desk", attribute: "state" }]);
  assert.equal(Object.hasOwn(fromState, "state_content"), false);

  const fromAttribute = convertNativeTileConfig({
    entity: "light.desk",
    state_content: "brightness",
  });
  assert.deepEqual(fromAttribute.states, [{ entity: "light.desk", attribute: "brightness" }]);
  assert.equal(Object.hasOwn(fromAttribute, "state_content"), false);

  const fromTimestamp = convertNativeTileConfig({
    entity: "light.desk",
    state_content: "last_changed",
  });
  assert.deepEqual(fromTimestamp.states, [{ entity: "light.desk", attribute: "last_changed" }]);

  const fromList = convertNativeTileConfig({
    entity: "light.desk",
    state_content: ["state", "brightness", "last-changed"],
  });
  assert.deepEqual(fromList.states, [
    { entity: "light.desk", attribute: "state" },
    { entity: "light.desk", attribute: "brightness" },
    { entity: "light.desk", attribute: "last-changed" },
  ]);
  assert.equal(Object.hasOwn(fromList, "state_content"), false);

  const fromEmptyList = convertNativeTileConfig({
    entity: "light.desk",
    state_content: [],
  });
  assert.equal(Object.hasOwn(fromEmptyList, "states"), false);
  assert.equal(Object.hasOwn(fromEmptyList, "state_content"), false);
});

test("convertNativeTileConfig converts native features into controls and preserves layout fidelity", () => {
  const defaultLayout = convertNativeTileConfig({
    type: "tile",
    entity: "light.desk",
    features: [{ type: "toggle" }, { type: "light-brightness" }],
  });
  assert.deepEqual(defaultLayout, {
    type: "custom:multi-entity-tile",
    entity: "light.desk",
    features_position: "bottom",
    controls: [{
      type: "native",
      entity: "light.desk",
      features: [{ type: "toggle" }, { type: "light-brightness" }],
    }],
  });
  assert.equal(Object.hasOwn(defaultLayout, "features"), false);

  const explicitInline = convertNativeTileConfig({
    type: "tile",
    entity: "light.desk",
    features_position: "inline",
    features: [{ type: "toggle" }],
  });
  assert.equal(explicitInline.features_position, "inline");
  assert.deepEqual(explicitInline.controls, [{
    type: "native",
    entity: "light.desk",
    features: [{ type: "toggle" }],
  }]);

  const explicitBottom = convertNativeTileConfig({
    type: "tile",
    entity: "light.desk",
    features_position: "bottom",
    features: [{ type: "toggle" }],
  });
  assert.equal(explicitBottom.features_position, "bottom");

  const vertical = convertNativeTileConfig({
    type: "tile",
    entity: "light.desk",
    vertical: true,
    features: [{ type: "toggle" }],
  });
  assert.equal(vertical.vertical, true);
  assert.equal(Object.hasOwn(vertical, "features_position"), false);
  assert.deepEqual(vertical.controls, [{
    type: "native",
    entity: "light.desk",
    features: [{ type: "toggle" }],
  }]);

  const emptyFeatures = convertNativeTileConfig({
    type: "tile",
    entity: "light.desk",
    features: [],
  });
  assert.equal(Object.hasOwn(emptyFeatures, "features"), false);
  assert.equal(Object.hasOwn(emptyFeatures, "controls"), false);
  assert.equal(Object.hasOwn(emptyFeatures, "features_position"), false);

  const mixedCustom = convertNativeTileConfig({
    type: "tile",
    entity: "light.desk",
    features: [
      { type: "toggle" },
      { type: "custom:service-call", entries: [{ label: "Preset" }] },
      { type: "light-brightness" },
    ],
  });
  assert.equal(Object.hasOwn(mixedCustom, "controls"), false);
  assert.equal(Object.hasOwn(mixedCustom, "features_position"), false);
  assert.deepEqual(mixedCustom.features, [
    { type: "toggle" },
    { type: "custom:service-call", entries: [{ label: "Preset" }] },
    { type: "light-brightness" },
  ]);
});

test("convertNativeTileConfig strips prototype pollution keys recursively", () => {
  const payload = JSON.parse(
    '{"type":"tile","entity":"light.desk","__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"bad":2},"card_mod":{"__proto__":{"nested":true},"style":"color:red"},"features":[{"type":"toggle","constructor":"evil","prototype":"evil"}]}',
  ) as unknown;

  const converted = convertNativeTileConfig(payload, "en");

  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(({} as Record<string, unknown>).nested, undefined);
  assert.equal(Object.hasOwn(converted, "__proto__"), false);
  assert.equal(Object.hasOwn(converted, "constructor"), false);
  assert.equal(Object.hasOwn(converted, "prototype"), false);
  assert.deepEqual(converted.card_mod, { style: "color:red" });
  assert.deepEqual(converted.controls, [{
    type: "native",
    entity: "light.desk",
    features: [{ type: "toggle" }],
  }]);
});

test("convertNativeTileConfig rejects invalid inputs in EN and pt-BR", () => {
  for (const invalid of [null, undefined, "tile", 42, true, [], new Date()]) {
    assert.throws(() => convertNativeTileConfig(invalid, "en"), /valid native Tile/);
    assert.throws(() => convertNativeTileConfig(invalid, "pt-BR"), /Tile nativo/);
  }

  for (const badType of ["entities", "custom:multi-entity-tile", "", 123, null]) {
    assert.throws(
      () => convertNativeTileConfig({ type: badType, entity: "light.desk" }, "en"),
      new RegExp(`Only native Tile.*${String(badType)}`),
    );
    assert.throws(
      () => convertNativeTileConfig({ type: badType, entity: "light.desk" }, "pt-BR"),
      new RegExp(`Apenas configurações de Tile nativo.*${String(badType)}`),
    );
  }

  for (const badEntity of [undefined, "", "light", "light.Desk", 42]) {
    assert.throws(() => convertNativeTileConfig({ type: "tile", entity: badEntity }, "en"), /valid entity in entity/);
    assert.throws(() => convertNativeTileConfig({ type: "tile", entity: badEntity }, "pt-BR"), /entidade válida em entity/);
  }

  for (const badPosition of ["top", "", 123, null]) {
    assert.throws(
      () => convertNativeTileConfig({ type: "tile", entity: "light.desk", features_position: badPosition }, "en"),
      /valid value in features_position/,
    );
    assert.throws(
      () => convertNativeTileConfig({ type: "tile", entity: "light.desk", features_position: badPosition }, "pt-BR"),
      /valor válido em features_position/,
    );
  }

  for (const nonNativeField of ["states", "controls"] as const) {
    assert.throws(
      () => convertNativeTileConfig({ type: "tile", entity: "light.desk", [nonNativeField]: [] }, "en"),
      new RegExp(`valid value in ${nonNativeField}`),
    );
    assert.throws(
      () => convertNativeTileConfig({ type: "tile", entity: "light.desk", [nonNativeField]: [] }, "pt-BR"),
      new RegExp(`valor válido em ${nonNativeField}`),
    );
  }

  for (const badStateContent of ["", "   ", 42, {}, null, ["state", ""], ["   "], [123]]) {
    assert.throws(
      () => convertNativeTileConfig({ type: "tile", entity: "light.desk", state_content: badStateContent }, "en"),
      /state_content/,
    );
    assert.throws(
      () => convertNativeTileConfig({ type: "tile", entity: "light.desk", state_content: badStateContent }, "pt-BR"),
      /state_content/,
    );
  }

  for (const badFeatures of ["toggle", null, {}, [null], [{}], [{ type: "" }], [{ type: "   " }], [{ type: 123 }], [[]]]) {
    assert.throws(
      () => convertNativeTileConfig({ type: "tile", entity: "light.desk", features: badFeatures }, "en"),
      /valid list in features/,
    );
    assert.throws(
      () => convertNativeTileConfig({ type: "tile", entity: "light.desk", features: badFeatures }, "pt-BR"),
      /lista válida em features/,
    );
  }
});

test("parseTileImportText parses valid JSON and rejects blank or invalid syntax in EN and pt-BR", () => {
  assert.deepEqual(
    parseTileImportText('{"type": "tile", "entity": "light.desk"}', "en"),
    { type: "tile", entity: "light.desk" },
  );

  for (const invalid of ["", "   \n", "type: tile\nentity: light.desk", "{bad"]) {
    assert.throws(() => parseTileImportText(invalid, "en"), /YAML or JSON syntax/);
    assert.throws(() => parseTileImportText(invalid, "pt-BR"), /sintaxe YAML ou JSON/);
  }
});
