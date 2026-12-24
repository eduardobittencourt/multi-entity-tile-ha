import assert from "node:assert/strict";
import { test } from "node:test";
import { featurePosition, sameConfig, validateControl } from "../src/config.ts";
import { localizedFieldHelper, localizedFieldLabel } from "../src/localization.ts";
import { collectVisibilityMeta } from "../src/visibility/dependencies.ts";

test("legacy buttons accept only supported domains, including when the button type is implicit", () => {
  for (const domain of ["button", "input_button", "scene", "script"]) {
    assert.doesNotThrow(() => validateControl({ entity: `${domain}.start` }));
  }
  for (const domain of ["constructor", "__proto__", "switch"]) {
    assert.throws(() => validateControl({ entity: `${domain}.start` }), /Use a button/);
  }
});

test("unknown and inherited names do not resolve to editor labels or helpers", () => {
  const hass = { states: {}, formatEntityName: () => "", localize: () => "Unexpected translation" };
  for (const name of ["unknown_field", "toString", "constructor", "__proto__"]) {
    assert.equal(localizedFieldLabel(name, hass), undefined);
    assert.equal(localizedFieldHelper(name, hass), undefined);
  }
  assert.equal(localizedFieldLabel("content", hass, "pt-BR"), "Conteúdo");
});

test("configuration comparison ignores missing optional values but preserves list order and length", () => {
  const first = { entity: "button.start", visibility: [{ condition: "state", state: "on" }] };
  const second = { type: "toggle", entity: "switch.desk" };
  const saved = { controls: [first, second] };
  assert.equal(sameConfig(saved, { controls: [{ ...first, label: undefined }, second] }), true);
  assert.equal(sameConfig(saved, { controls: [second, first] }), false);
  assert.equal(sameConfig(saved, { controls: [first, second, undefined] }), false);
  assert.equal(sameConfig(saved, { controls: [{ ...first, visibility: [] }, second] }), false);
});

test("vertical layout overrides the saved feature position without changing it", () => {
  const card = { entity: "light.desk", controls: [{ entity: "button.start" }] };
  assert.equal(featurePosition({ ...card, controls: [] }), "bottom");
  assert.equal(featurePosition(card), "inline");
  assert.equal(featurePosition({ ...card, features_position: "bottom" }), "bottom");
  const vertical = { ...card, features_position: "inline", vertical: true };
  assert.equal(featurePosition(vertical), "bottom");
  assert.equal(vertical.features_position, "inline");
});

test("visibility dependencies distinguish native references from literal states and numeric thresholds", () => {
  const conditions = [{ condition: "and", conditions: [
    { condition: "state", state: ["sensor.reference", "off"] },
    { condition: "numeric_state", entity: "sensor.temp", above: "0.5", below: "input_number.limit" },
    { condition: "location", target: { area_id: "office" } },
  ] }];
  for (const native of [false, true]) {
    const { entity, dependencies } = collectVisibilityMeta(conditions, "switch.desk", native);
    assert.equal(entity, "switch.desk");
    const ids = ["switch.desk", "sensor.temp", "input_number.limit"];
    if (native) ids.push("sensor.reference");
    assert.deepEqual(new Set(dependencies.entityIds), new Set(ids));
    assert.equal(dependencies.hasLocation, true);
    assert.equal(dependencies.trackAllZones, native);
  }
});
