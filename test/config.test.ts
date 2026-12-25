import assert from "node:assert/strict";
import { test } from "node:test";
import {
  featureColumns, featurePosition, isStateValueHidden, sameConfig, validateConfig, validateControl, validateState,
} from "../src/config.ts";
import {
  collectCardEntityRefs, collectEntryEntityRefs, collectVisibilityEntityRefs,
  missingEntities, trackedEntitiesExistenceChanged,
} from "../src/editor/missing-entities.ts";
import { localizedFieldHelper, localizedFieldLabel } from "../src/localization.ts";
import {
  isLiveConditionPreview, setLiveConditionPreview, subscribeLiveConditionPreview,
} from "../src/runtime/preview-conditions.ts";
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

test("features_columns validation accepts integers 1..4 or undefined and rejects invalid values in EN and pt-BR", () => {
  assert.doesNotThrow(() => validateConfig({ entity: "light.desk" }, "en"));
  for (const columns of [1, 2, 3, 4] as const) {
    assert.doesNotThrow(() => validateConfig({ entity: "light.desk", features_columns: columns }, "en"));
    assert.doesNotThrow(() => validateConfig({ entity: "light.desk", features_columns: columns }, "pt-BR"));
  }
  for (const invalid of ["2", "auto", "", 2.5, 0, -1, 5, Number.NaN, Number.POSITIVE_INFINITY, null, true, false, {}, []]) {
    assert.throws(
      () => validateConfig({ entity: "light.desk", features_columns: invalid }, "en"),
      /1 to 4.*features_columns/,
    );
    assert.throws(
      () => validateConfig({ entity: "light.desk", features_columns: invalid }, "pt-BR"),
      /1 a 4.*features_columns/,
    );
  }
});

test("featureColumns calculates automatic defaults and explicit limits across inline, bottom, and vertical layouts", () => {
  const inlineCard = { entity: "light.desk", controls: [{ entity: "button.start" }] };
  const bottomCard = { ...inlineCard, features_position: "bottom" };
  const verticalCard = { ...inlineCard, features_position: "inline", vertical: true };

  // Zero or negative below count always returns 0.
  assert.equal(featureColumns(inlineCard, 0), 0);
  assert.equal(featureColumns({ ...bottomCard, features_columns: 4 }, 0), 0);
  assert.equal(featureColumns({ ...verticalCard, features_columns: 2 }, -1), 0);

  // Automatic (omitted): inline caps at 3 (shrinking to belowCount), bottom/vertical always use 1.
  assert.equal(featureColumns(inlineCard, 1), 1);
  assert.equal(featureColumns(inlineCard, 2), 2);
  assert.equal(featureColumns(inlineCard, 3), 3);
  assert.equal(featureColumns(inlineCard, 4), 3);
  assert.equal(featureColumns(bottomCard, 4), 1);
  assert.equal(featureColumns(verticalCard, 4), 1);
  assert.equal(featureColumns(undefined, 3, true), 3);
  assert.equal(featureColumns(undefined, 3, false), 1);

  // Explicit 1..4 applies in inline, bottom, and vertical layouts and shrinks to visible below count.
  for (const base of [inlineCard, bottomCard, verticalCard]) {
    assert.equal(featureColumns({ ...base, features_columns: 1 }, 4), 1);
    assert.equal(featureColumns({ ...base, features_columns: 2 }, 1), 1);
    assert.equal(featureColumns({ ...base, features_columns: 2 }, 2), 2);
    assert.equal(featureColumns({ ...base, features_columns: 2 }, 4), 2);
    assert.equal(featureColumns({ ...base, features_columns: 3 }, 2), 2);
    assert.equal(featureColumns({ ...base, features_columns: 3 }, 3), 3);
    assert.equal(featureColumns({ ...base, features_columns: 3 }, 5), 3);
    assert.equal(featureColumns({ ...base, features_columns: 4 }, 2), 2);
    assert.equal(featureColumns({ ...base, features_columns: 4 }, 4), 4);
    assert.equal(featureColumns({ ...base, features_columns: 4 }, 6), 4);
  }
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

test("state validation accepts boolean hide flags and rejects non-boolean values in EN and pt-BR", () => {
  assert.doesNotThrow(() => validateState({ entity: "sensor.temp" }));
  assert.doesNotThrow(() => validateState({ entity: "sensor.temp", hide_unknown: true, hide_unavailable: false }));
  for (const key of ["hide_unknown", "hide_unavailable"] as const) {
    for (const invalid of ["true", 1, null, {}]) {
      assert.throws(
        () => validateState({ entity: "sensor.temp", [key]: invalid as unknown as boolean }, "en"),
        new RegExp(`boolean.*${key}.*sensor\\.temp`),
      );
      assert.throws(
        () => validateState({ entity: "sensor.temp", [key]: invalid as unknown as boolean }, "pt-BR"),
        new RegExp(`booleano.*${key}.*sensor\\.temp`),
      );
    }
  }
});

test("isStateValueHidden evaluates displayed values and preserves valid attributes and timestamps", () => {
  const unavailable = { entity_id: "sensor.temp", state: "unavailable" };
  const unknown = { entity_id: "sensor.temp", state: "unknown" };
  const normal = { entity_id: "sensor.temp", state: "22" };

  // Default (flags omitted or false) and absent state object never hide.
  assert.equal(isStateValueHidden({}, unavailable), false);
  assert.equal(isStateValueHidden({ hide_unknown: false, hide_unavailable: false }, unknown), false);
  assert.equal(isStateValueHidden({ hide_unknown: true, hide_unavailable: true }, undefined), false);

  // Independent flags on entity state (implicit and explicit attribute: "state").
  assert.equal(isStateValueHidden({ hide_unknown: true }, unknown), true);
  assert.equal(isStateValueHidden({ hide_unknown: true }, unavailable), false);
  assert.equal(isStateValueHidden({ hide_unavailable: true }, unavailable), true);
  assert.equal(isStateValueHidden({ hide_unavailable: true }, unknown), false);
  assert.equal(isStateValueHidden({ attribute: "state", hide_unknown: true }, unknown), true);
  assert.equal(isStateValueHidden({ attribute: "state", hide_unavailable: true }, unavailable), true);
  assert.equal(isStateValueHidden({ hide_unknown: true, hide_unavailable: true }, normal), false);

  // Timestamps (including hyphenated HA aliases) preserve valid values even when entity state is unknown/unavailable.
  for (const [attr, prop] of [
    ["last_changed", "last_changed"],
    ["last-changed", "last_changed"],
    ["last_updated", "last_updated"],
    ["last-updated", "last_updated"],
  ] as const) {
    assert.equal(isStateValueHidden(
      { attribute: attr, hide_unavailable: true, hide_unknown: true },
      { ...unavailable, [prop]: "2026-12-24T10:00:00Z" },
    ), false);
    assert.equal(isStateValueHidden(
      { attribute: attr, hide_unavailable: true },
      unavailable,
    ), true);
    assert.equal(isStateValueHidden(
      { attribute: attr, hide_unknown: true },
      { ...normal, attributes: { [attr]: "unknown" } },
    ), true);
    assert.equal(isStateValueHidden(
      { attribute: attr, hide_unknown: true },
      { ...normal, [prop]: "unknown" },
    ), true);
  }
  // Non-timestamp top-level fields (such as last_reported) are not read as state-display timestamps.
  assert.equal(isStateValueHidden(
    { attribute: "last_reported", hide_unavailable: true },
    { ...unavailable, last_reported: "2026-12-24T10:00:00Z" } as typeof unavailable,
  ), true);

  // Regular attributes preserve valid values (including falsy 0, false, "") even when state is unavailable/unknown.
  for (const valid of [0, false, ""]) {
    assert.equal(isStateValueHidden(
      { attribute: "val", hide_unknown: true, hide_unavailable: true },
      { ...unavailable, attributes: { val: valid } },
    ), false);
    assert.equal(isStateValueHidden(
      { attribute: "val", hide_unknown: true, hide_unavailable: true },
      { ...unknown, attributes: { val: valid } },
    ), false);
  }

  // Attribute literally "unknown" or "unavailable" hides even on normal state.
  assert.equal(isStateValueHidden(
    { attribute: "mode", hide_unknown: true },
    { ...normal, attributes: { mode: "unknown" } },
  ), true);
  assert.equal(isStateValueHidden(
    { attribute: "mode", hide_unavailable: true },
    { ...normal, attributes: { mode: "unavailable" } },
  ), true);
  assert.equal(isStateValueHidden(
    { attribute: "mode", hide_unknown: true },
    { ...normal, attributes: { mode: "unavailable" } },
  ), false);

  // Absent (undefined/null) or inherited attribute falls back to stateObj.state.
  for (const obj of [
    { ...unavailable, attributes: {} },
    { ...unavailable, attributes: { brightness: null } },
    unavailable,
  ]) {
    assert.equal(isStateValueHidden({ attribute: "brightness", hide_unavailable: true }, obj), true);
  }
  assert.equal(isStateValueHidden({ attribute: "toString", hide_unavailable: true }, { ...unavailable, attributes: {} }), true);
  assert.equal(isStateValueHidden({ attribute: "brightness", hide_unavailable: true, hide_unknown: true }, { ...normal, attributes: {} }), false);
});

test("live condition preview bridge tracks owners by snapshot, notifies only on changes and unsubscribes idempotently", () => {
  const ownerA = {};
  const ownerB = {};
  const configA = {
    entity: "light.desk",
    states: [{ entity: "sensor.temp", hide_unavailable: true }],
  };
  const configB = {
    entity: "switch.fan",
    controls: [{ type: "toggle" as const, entity: "switch.fan", visibility: [{ condition: "state", state: "on" }] }],
  };

  let calls = 0;
  let selfUnsubCalls = 0;
  const unsubscribe = subscribeLiveConditionPreview(() => { calls++; });
  let unsubSelf: () => void = () => {};
  unsubSelf = subscribeLiveConditionPreview(() => {
    selfUnsubCalls++;
    unsubSelf();
  });

  try {
    assert.equal(isLiveConditionPreview(undefined), false);
    assert.equal(isLiveConditionPreview(configA), false);

    // Unregistering an absent owner does not notify.
    setLiveConditionPreview(ownerA, undefined);
    assert.equal(calls, 0);

    // Registering ownerA notifies both listeners; self-unsubscribing listener does not skip sibling.
    setLiveConditionPreview(ownerA, configA);
    assert.equal(calls, 1);
    assert.equal(selfUnsubCalls, 1);
    assert.equal(isLiveConditionPreview(configA), true);
    assert.equal(isLiveConditionPreview({ ...configA, name: undefined }), true);
    assert.equal(isLiveConditionPreview(configB), false);

    // Re-registering an equivalent config does not notify again.
    setLiveConditionPreview(ownerA, structuredClone(configA));
    assert.equal(calls, 1);

    // Registering a distinct config clones the snapshot so later caller mutations do not affect it.
    const mutable = {
      entity: "light.desk",
      name: "Mutable",
      states: [{ entity: "sensor.temp", hide_unavailable: true }],
    };
    const expectedSnapshot = structuredClone(mutable);
    setLiveConditionPreview(ownerA, mutable);
    assert.equal(calls, 2);
    mutable.entity = "light.mutated";
    mutable.states[0]!.entity = "sensor.mutated";
    assert.equal(isLiveConditionPreview(expectedSnapshot), true);
    assert.equal(isLiveConditionPreview(mutable), false);

    // Updating ownerA to a different config notifies once.
    const updatedA = { ...configA, name: "Desk" };
    setLiveConditionPreview(ownerA, updatedA);
    assert.equal(calls, 3);
    assert.equal(isLiveConditionPreview(expectedSnapshot), false);
    assert.equal(isLiveConditionPreview(updatedA), true);

    // Registering ownerB keeps both active; removing ownerA leaves ownerB active.
    setLiveConditionPreview(ownerB, configB);
    assert.equal(calls, 4);
    assert.equal(isLiveConditionPreview(updatedA), true);
    assert.equal(isLiveConditionPreview(configB), true);

    setLiveConditionPreview(ownerA, undefined);
    assert.equal(calls, 5);
    assert.equal(isLiveConditionPreview(updatedA), false);
    assert.equal(isLiveConditionPreview(configB), true);

    // Unsubscribing is idempotent and stops further notifications.
    unsubscribe();
    unsubscribe();
    setLiveConditionPreview(ownerB, undefined);
    assert.equal(calls, 5);
    assert.equal(selfUnsubCalls, 1);
    assert.equal(isLiveConditionPreview(configB), false);
  } finally {
    unsubscribe();
    unsubSelf();
    setLiveConditionPreview(ownerA, undefined);
    setLiveConditionPreview(ownerB, undefined);
  }
});

test("missing-entity inspection collects unambiguous refs across card fields, entries and nested visibility", () => {
  assert.deepEqual(collectVisibilityEntityRefs(undefined), []);
  assert.deepEqual(collectVisibilityEntityRefs([]), []);

  const visibility = [
    null as unknown as Record<string, unknown>,
    { condition: "state", entity_id: ["sensor.one", "invalid"], state: "v2.1", state_not: ["sensor.literal", "v3.0"] },
    { condition: "state", entity: "sensor.two", target: { entity_id: "zone.ignored_non_location" } },
    { condition: "zone", entity_id: "person.alex", zone: "zone.home" },
    { condition: "location", target: { entity_id: ["zone.office", "person.ignored", "not-an-entity"] } },
    { condition: "location", target: null as unknown as Record<string, unknown> },
    { condition: "numeric_state", entity_id: "sensor.one", above: "0.5", below: "input_number.limit" },
    { condition: "numeric_state", entity: "sensor.three", above: "input_number.min", below: 42 },
    { condition: "sun", after: "sunset" },
    {
      condition: "and",
      conditions: [
        {
          condition: "or",
          conditions: [{ condition: "state", entity_id: "binary_sensor.door", state: "on" }],
        },
        {
          condition: "not",
          conditions: { condition: "state", entity_id: "switch.nested_single", state: "off" },
        },
      ],
    },
  ];

  assert.deepEqual(collectVisibilityEntityRefs(visibility), [
    "sensor.one",
    "sensor.two",
    "person.alex",
    "zone.home",
    "zone.office",
    "input_number.limit",
    "sensor.three",
    "input_number.min",
    "sun.sun",
    "binary_sensor.door",
    "switch.nested_single",
  ]);

  assert.deepEqual(
    collectEntryEntityRefs({
      entity: "sensor.entry",
      visibility: [{ condition: "state", entity_id: "sensor.entry", state: "v2.1" }, { condition: "sun" }],
    }),
    ["sensor.entry", "sun.sun"],
  );
  assert.deepEqual(collectEntryEntityRefs({ entity: "invalid" }), []);

  const cardRefs = collectCardEntityRefs(
    {
      entity: "light.main",
      icon_entity: "light.icon",
      title_entity: "light.title",
      more_info_entity: "light.main",
    },
    [
      { entity: "sensor.state_one" },
      { entity: "light.icon", visibility: [{ condition: "state", entity_id: "binary_sensor.vis_state", state: "on" }] },
    ],
    [
      {
        type: "native",
        entity: "switch.ctrl",
        visibility: [{ condition: "location", target: { entity_id: "zone.work" } }],
      },
    ],
  );
  assert.deepEqual(cardRefs, [
    "light.main",
    "light.icon",
    "light.title",
    "sensor.state_one",
    "binary_sensor.vis_state",
    "switch.ctrl",
    "zone.work",
  ]);

  assert.deepEqual(collectCardEntityRefs(undefined, [{ entity: "sensor.only" }], []), ["sensor.only"]);
});

test("missingEntities and trackedEntitiesExistenceChanged ignore undefined states and handle prototype keys safely", () => {
  assert.deepEqual(missingEntities(["light.desk", "sensor.missing"], undefined), []);

  const states = {
    "light.desk": { entity_id: "light.desk", state: "on" },
  };
  assert.deepEqual(
    missingEntities(["light.desk", "sensor.missing", "sensor.missing", "toString", "constructor", "__proto__"], states),
    ["sensor.missing", "toString", "constructor", "__proto__"],
  );

  // Undefined transitions and identical snapshot references.
  assert.equal(trackedEntitiesExistenceChanged(["light.desk"], undefined, undefined), false);
  assert.equal(trackedEntitiesExistenceChanged(["light.desk"], undefined, states), true);
  assert.equal(trackedEntitiesExistenceChanged(["light.desk"], states, undefined), true);
  assert.equal(trackedEntitiesExistenceChanged(["light.desk"], states, states), false);

  // Value changes to existing tracked entities and unrelated additions do not flip existence.
  const sameExistence = {
    "light.desk": { entity_id: "light.desk", state: "off" },
    "sensor.unrelated": { entity_id: "sensor.unrelated", state: "1" },
  };
  assert.equal(
    trackedEntitiesExistenceChanged(["light.desk", "sensor.missing", "toString"], states, sameExistence),
    false,
  );

  // Appearance of a missing tracked entity or disappearance of an existing tracked entity triggers refresh.
  const appeared = {
    ...sameExistence,
    "sensor.missing": { entity_id: "sensor.missing", state: "ok" },
  };
  assert.equal(trackedEntitiesExistenceChanged(["light.desk", "sensor.missing"], sameExistence, appeared), true);
  assert.equal(trackedEntitiesExistenceChanged(["light.desk", "sensor.missing"], appeared, sameExistence), true);
});
