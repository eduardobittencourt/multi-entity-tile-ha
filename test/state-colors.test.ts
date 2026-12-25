import assert from "node:assert/strict";
import { test } from "node:test";
import { displayedValue, validateState } from "../src/config.ts";
import { collectEntryEntityRefs } from "../src/editor/missing-entities.ts";
import { activeColorRule, colorNames, stateColor, validRule, type ColorRule } from "../src/state-colors.ts";
import type { StateConfig } from "../src/types.ts";

test("state colors validate the palette, hex and one complete operator per rule", () => {
  const entity = "sensor.test";
  for (const color of [...colorNames, "#abc", "#ff44AB"] as const) {
    validateState({ entity, color });
    assert.ok(stateColor({ color }, 0));
  }
  const invalid: StateConfig[] = [
    // @ts-expect-error Arbitrary CSS is not a supported color.
    { entity, color: "url(bad)" },
    // @ts-expect-error Multiple operators are ambiguous.
    { entity, color_rules: [{ color: "blue", above: 1, below: 2 }] },
    // @ts-expect-error Numeric thresholds must be numbers.
    { entity, color_rules: [{ color: "red", below: "1" }] },
    { entity, color: "#foo" },
    { entity, color_rules: [{ color: "#aab", between: [4, 1] }] },
  ];
  for (const state of invalid) assert.throws(() => validateState(state), /color/);
  for (const operand of [null, [], {}, { below: Infinity }, { contains: 1 }, { eq: "" }, { between: [2] },
    { ne: null }, { extra: 2 }, { above: true }]) {
    assert.equal(validRule({ color: "red", ...operand }), false);
  }
  assert.equal(validRule(null), false);
});

test("rules use first match, strict decimal parsing and raw attributes or timestamps", () => {
  const matches = (rule: ColorRule, v: unknown) => stateColor({ color_rules: [rule] }, v) !== "";
  const color = "#abc";
  for (const value of ["", "  ", "unknown", "unavailable", false, "12px", "0x10", [], undefined, Infinity]) {
    assert.equal(matches({ color, below: 30 }, value), false);
    assert.equal(matches({ color, ne: 0 }, value), false);
  }
  assert.ok(matches({ color, eq: 0 }, "0.00"));
  assert.ok(matches({ color, eq: false }, false));
  assert.ok(matches({ color, eq: "unknown" }, "unknown"));
  assert.ok(matches({ color, ne: "unavailable" }, "on"));
  assert.ok(matches({ color, gte: 10 }, "1e1"));
  assert.ok(matches({ color, lte: 10 }, 10));
  assert.ok(matches({ color, above: -1 }, "-.5"));
  assert.ok(matches({ color, contains: "pm" }, "12pm"));
  assert.ok(!matches({ color, contains: "pm" }, "12PM"));
  for (const value of [1, 2, 3]) assert.ok(matches({ color, between: [1, 3] }, value));
  const config = { color, color_rules: [{ below: 2, color: "#aaa" }, { above: 0, color: "#bbb" }] } as const;
  assert.equal(stateColor({ ...config, color_rules: [...config.color_rules] }, 1), "#aaa");
  assert.equal(stateColor({ ...config, color_rules: [...config.color_rules] }, "unknown"), color);
  const state = { entity_id: "sensor.test", state: "unavailable", attributes: { count: 0 }, last_changed: "2026-12-25" };
  assert.equal(displayedValue({ attribute: "count" }, state), 0);
  assert.equal(displayedValue({ attribute: "last-changed" }, state), "2026-12-25");
  assert.equal(displayedValue({}, undefined), undefined);
});

test("condition rules require a nonempty list and compete with comparisons in order", () => {
  const condition = { condition: "state", state: "on" };
  const rule: ColorRule = { conditions: [condition], color: "#abc" };
  assert.ok(validRule(rule));
  for (const conditions of [null, condition, [], [null], [[]], ["on"]]) {
    assert.equal(validRule({ conditions, color: "red" }), false);
  }
  // @ts-expect-error HA conditions and simple comparisons are mutually exclusive.
  const ambiguous: ColorRule = { ...rule, eq: "on" };
  assert.equal(validRule(ambiguous), false);
  const config: StateConfig = { entity: "light.desk", color: "#00f", color_rules: [rule, { eq: "on", color: "#def" }] };
  assert.equal(stateColor(config, "on", [true]), "#abc");
  assert.equal(stateColor(config, "", [true]), "#abc");
  assert.equal(stateColor(config, "on", [false]), "#def");
  assert.equal(stateColor(config, "off"), "#00f");
  assert.equal(activeColorRule(config.color_rules, undefined, [true]), -1);
  assert.equal(stateColor(config, undefined, [true]), "#00f");
  assert.deepEqual(
    collectEntryEntityRefs({
      entity: "light.desk",
      color_rules: [
        null as unknown as ColorRule,
        { color: "red", conditions: [{ condition: "state", entity_id: "binary_sensor.charging", state: "on" }] },
      ],
    }),
    ["light.desk", "binary_sensor.charging"],
  );
});
