import type { FixtureElement } from "./types.ts";
import type { HomeAssistant, VisibilityCondition } from "../src/types.ts";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

// Count work rather than elapsed time so CI can check the same limits on every runner.
const updates = 1000;
const groups = 8;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ path: fileURLToPath(new URL("../.build/tile-fixture.js", import.meta.url)) });
  await page.addScriptTag({ path: fileURLToPath(new URL("../multi-entity-tile.js", import.meta.url)) });
  const result = await page.evaluate(async ({ updates, groups }) => {
    let evaluations = 0;
    const hook = window.installNativeVisibility(([condition], hass) => {
      evaluations++;
      return typeof condition?.entity === "string" && hass.states[condition.entity]?.state === condition.state;
    });
    let hass = window.makeHass();
    const controls = Array.from({ length: groups }, (_, index) => {
      const entity = `switch.item_${index}`;
      const gate = `binary_sensor.gate_${index}`;
      hass.states[entity] = { entity_id: entity, state: "off" };
      hass.states[gate] = { entity_id: gate, state: "off" };
      const visibility: VisibilityCondition[] = [{ condition: "state", entity: gate, state: "on" }];
      return { type: "toggle", entity, visibility };
    });
    // Two controls share the first gate and should share its observer.
    if (!controls[0]) throw new Error("At least one visibility group is required");
    controls.push({ ...controls[0], entity: "switch.desk" });
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    card.setConfig({ entity: "light.desk", controls });
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const renderer = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const tile = renderer();
    const observers = Array.from(card.shadowRoot.querySelectorAll("multi-entity-tile-visibility"));
    function change(entity: string, state: string) {
      const states: HomeAssistant["states"] = { ...hass.states, [entity]: { entity_id: entity, state } };
      hass = { ...hass, states };
      card.hass = hass;
    }
    function measure(entity: string) {
      const writes = tile.hassWrites;
      evaluations = 0;
      for (let i = 0; i < updates; i++) change(entity, i % 2 ? "off" : "unavailable");
      return { tileWrites: tile.hassWrites - writes, evaluations };
    }
    const counts = {
      unrelated: measure("sensor.other"),
      hidden: measure("switch.item_0"),
      condition: measure("binary_sensor.gate_0"),
      primary: measure("light.desk"),
    };
    const stable = tile === renderer() && observers.every((node) => node.parentNode === card.shadowRoot);
    const listeners = hook.listenerCount;
    change("binary_sensor.gate_0", "on");
    const shown = renderer()._config.features?.map((feature) => feature.entity);
    return { counts, stable, observers: observers.length, listeners, shown };
  }, { updates, groups });

  console.log(`Chromium ${browser.version()}, ${groups} visibility groups, ${updates} updates per scenario`);
  console.table(result.counts);
  assert.deepEqual(result, {
    counts: {
      unrelated: { tileWrites: 0, evaluations: 0 },
      hidden: { tileWrites: 0, evaluations: 0 },
      condition: { tileWrites: 0, evaluations: updates },
      primary: { tileWrites: updates, evaluations: 0 },
    },
    stable: true,
    observers: groups,
    listeners: groups,
    shown: ["switch.item_0", "switch.desk"],
  });
} finally {
  await browser.close();
}
