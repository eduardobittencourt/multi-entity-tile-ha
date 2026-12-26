import type { FixtureElement, FixtureConstructor } from "./types.ts";
import type { CardConfig, FeatureConfig, VisibilityCondition } from "../src/types.ts";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { after, before, beforeEach, afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import type { Browser, Page } from "playwright";
import { chromium } from "playwright";
import { CoverageCollector } from "./coverage.ts";

const fixture = fileURLToPath(new URL("../.build/tile-fixture.js", import.meta.url));
const coveragePath = process.env.COVERAGE_LCOV;
const modulePath = fileURLToPath(new URL(coveragePath ? "../.build/coverage.js" : "../multi-entity-tile.js", import.meta.url));
const coverage = coveragePath ? new CoverageCollector(modulePath) : undefined;
let browser: Browser;
let page: Page;

before(async () => { browser = await chromium.launch(); });
after(async () => {
  await browser?.close();
  if (!coverage || !coveragePath) return;
  await coverage.writeLcov(coveragePath);
  const map: { sources: string[] } = JSON.parse(await readFile(`${modulePath}.map`, "utf8"));
  const report = await readFile(coveragePath, "utf8");
  const reported = [...report.matchAll(/^SF:(.+)$/gm)].map((match) => match[1]);
  assert.ok(map.sources.length > 1, "Expected a multi-module card build");
  const expected = map.sources.map((source) => relative(process.cwd(), resolve(dirname(modulePath), source)).replaceAll("\\", "/"));
  assert.deepEqual(reported.sort(), expected.sort());
});
beforeEach(async () => {
  page = await browser.newPage();
  if (coverage) await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await page.addScriptTag({ path: fixture });
  await page.addScriptTag({ path: modulePath });
});
afterEach(async () => {
  if (coverage && page) coverage.addEntries(await page.coverage.stopJSCoverage());
  await page?.close();
});

test("editor templates are created on first use and shared across editors", async () => {
  const isolated = await browser.newPage();
  try {
    await isolated.addScriptTag({ path: fixture });
    const counter = await isolated.evaluateHandle(() => {
      let count = 0;
      document.createElement = new Proxy(document.createElement, {
        apply(target, receiver, args) {
          if (args[0] === "template") count++;
          return Reflect.apply(target, receiver, args);
        },
      });
      return () => count;
    });
    await isolated.addScriptTag({ path: modulePath });
    const result = await counter.evaluate(async (count) => {
      const card = document.createElement("multi-entity-tile") as FixtureElement;
      card.setConfig({ entity: "light.desk" });
      card.hass = window.makeHass();
      await customElements.whenDefined("multi-entity-tile-renderer");
      const before = count();
      const Card = customElements.get("multi-entity-tile") as FixtureConstructor;
      const openEditor = async () => {
        const editor = await Card.getConfigElement();
        editor.hass = window.makeHass();
        editor.setConfig({ entity: "light.desk", states: [{ entity: "sensor.progress" }],
          controls: [{ type: "toggle", entity: "switch.desk" }] });
        return count();
      };
      return { before, first: await openEditor(), second: await openEditor() };
    });
    assert.equal(result.before, 0);
    assert.ok(result.first > 0);
    assert.equal(result.second, result.first);
  } finally {
    await isolated.close();
  }
});

test("editor holds incompatible controls in the draft and preserves compatible features", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    editor.hass = window.makeHass();
    editor.setConfig({
      entity: "sensor.progress",
      controls: [{
        type: "native", entity: "light.desk",
        features: [{ type: "toggle" }, { type: "light-brightness" }],
      }],
    });
    const configs: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => configs.push(detail.config));
    const root = editor.shadowRoot!;
    root.querySelector<FixtureElement>('[data-action="edit"]')!.click();
    const form = root.querySelector<FixtureElement>(".control-detail ha-form")!;
    form.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...form.data, entity: "switch.desk" } },
    }));
    const before = configs.length;
    const hint = root.querySelector<FixtureElement>(".control-detail .hint")!.textContent;
    const draftEntity = root.querySelector<FixtureElement>(".sub-title")!.textContent;
    root.querySelector<FixtureElement>("hui-card-features-editor")!.dispatchEvent(new CustomEvent("features-changed", {
      detail: { features: [{ type: "toggle" }] },
    }));
    return { before, hint, draftEntity, controls: configs.at(-1)?.controls };
  });
  assert.equal(result.before, 0);
  assert.match(result.hint, /light-brightness/);
  assert.equal(result.draftEntity, "switch.desk");
  assert.deepEqual(result.controls, [{ type: "native", entity: "switch.desk", features: [{ type: "toggle" }] }]);
});

test("clearing the final feature removes the control once and keeps its visibility draft", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    editor.hass = window.makeHass();
    const control = {
      type: "native", entity: "light.desk", features: [{ type: "toggle" }],
      visibility: [{ condition: "state", state: "on" }],
    };
    editor.setConfig({ entity: "light.desk", controls: [structuredClone(control)] });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => published.push(detail.config));
    editor.shadowRoot.querySelector<FixtureElement>('[data-action="edit"]')!.click();
    const picker = editor.shadowRoot.querySelector("hui-card-features-editor")!;
    for (const features of [[], [], control.features]) {
      picker.dispatchEvent(new CustomEvent("features-changed", { detail: { features } }));
    }
    return { control, controls: published.map((config) => config.controls) };
  });
  assert.deepEqual(result.controls, [[], [result.control]]);
});

test("editor retains the published control until a replacement is ready", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    editor.hass = window.makeHass();
    const original = { type: "native", entity: "button.start", features: [{ type: "button" }] };
    const config = { entity: "sensor.progress", controls: [original] };
    editor.setConfig(config);
    const root = editor.shadowRoot!;
    const configs: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => configs.push(detail.config));
    const mainForm = root.querySelector<FixtureElement>(".content")!;
    const incomplete = { ...config, states: [{}] };
    mainForm.data = incomplete;
    mainForm.dispatchEvent(new CustomEvent("value-changed", { detail: { value: incomplete } }));
    root.querySelector<FixtureElement>('[data-action="edit"]')!.click();
    const form = root.querySelector<FixtureElement>(".control-detail ha-form")!;
    form.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...original, entity: "sensor.progress" } },
    }));
    const picker = root.querySelector<FixtureElement>("hui-card-features-editor")!;
    picker.dispatchEvent(new CustomEvent("features-changed", { detail: { features: [] } }));
    const countBeforeReplacement = configs.length;
    const waiting = root.querySelector<FixtureElement>(".control-detail .hint")!.textContent;
    picker.dispatchEvent(new CustomEvent("features-changed", { detail: { features: [{ type: "bar-gauge" }] } }));
    const draftPreserved = mainForm.data === incomplete && !root.querySelector<FixtureElement>(".config-hint")!.hidden;
    return { countBeforeReplacement, waiting, count: configs.length, draftPreserved, published: configs[0] };
  });
  assert.equal(result.countBeforeReplacement, 0);
  assert.match(result.waiting, /previous control stays on the card/);
  assert.equal(result.count, 1);
  assert.equal(result.draftPreserved, true);
  assert.deepEqual(result.published, {
    entity: "sensor.progress",
    controls: [{ type: "native", entity: "sensor.progress", features: [{ type: "bar-gauge" }] }],
  });
});

test("removing a draft control leaves the saved configuration alone", async () => {
  const emitted = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    editor.setConfig({ entity: "sensor.progress" });
    let events = 0;
    editor.addEventListener("config-changed", () => { events++; });
    const root = editor.shadowRoot!;
    root.querySelector<FixtureElement>(".add-control")!.click();
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelector<FixtureElement>('[data-action="remove"]')!.click();
    return events;
  });
  assert.equal(emitted, 0);
});

test("editor keeps drafts for equivalent configurations and rejects incomplete states", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    const config = { entity: "sensor.progress", name: "Washer", icon_entity: undefined };
    editor.setConfig(config);
    const root = editor.shadowRoot!;
    root.querySelector<FixtureElement>(".add-control")!.click();
    const entry = root.querySelector<FixtureElement>(".control-detail")!;
    entry.querySelector<FixtureElement>("ha-form")!.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { entity: "button.start" } },
    }));
    const draftWarningHidden = entry.querySelector<FixtureElement>(".hint")!.hidden;
    editor.setConfig({ name: "Washer", entity: "sensor.progress" });
    let emitted = 0;
    editor.addEventListener("config-changed", () => { emitted++; });
    root.querySelector<FixtureElement>(".content")!.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...config, states: [{}] } },
    }));
    return { sameEntry: entry === root.querySelector<FixtureElement>(".control-detail")!, open: !root.querySelector<FixtureElement>(".sub-view")!.hidden, draftWarningHidden,
      emitted, error: root.querySelector<FixtureElement>(".config-hint")!.textContent };
  });
  assert.equal(result.sameEntry, true);
  assert.equal(result.open, true);
  assert.equal(result.draftWarningHidden, true);
  assert.equal(result.emitted, 0);
  assert.match(result.error, /states/);
});

test("the controls panel opens one detail view and returns to the reorderable list", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass();
    editor.setConfig({
      entity: "sensor.progress",
      features_position: "bottom",
      controls: [
        { type: "native", entity: "button.start", features: [{ type: "button" }] },
        { type: "toggle", entity: "switch.desk" },
      ],
    });
    const configs: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      configs.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot!;
    const panel = root.querySelector<FixtureElement>(".controls-panel")!;
    const initiallyCollapsed = !panel.expanded;
    panel.shadowRoot!.querySelector<FixtureElement>("button")!.click();
    root.querySelector<FixtureElement>('[data-action="edit"]')!.click();
    const detailShown = root.querySelector<FixtureElement>(".main-view")!.hidden && !root.querySelector<FixtureElement>(".sub-view")!.hidden;
    const picker = root.querySelector<FixtureElement>("hui-card-features-editor")!;
    let nativeEditor: { config: FeatureConfig; saveConfig(feature: FeatureConfig): void } | undefined;
    editor.addEventListener("edit-sub-element", ({ detail }) => { nativeEditor = detail; }, { once: true });
    picker.dispatchEvent(new CustomEvent("edit-detail-element", {
      detail: { subElementConfig: { index: 0, elementConfig: picker.features[0] } },
    }));
    nativeEditor!.saveConfig({ ...nativeEditor!.config, action_name: "Start" });
    const savedControl = configs.at(-1)?.controls?.[0];
    if (savedControl?.type !== "native") throw new Error("Expected a native control");
    const savedFeature = savedControl.features[0];
    root.querySelector<FixtureElement>(".back-button")!.click();
    const listShown = panel.expanded && !root.querySelector<FixtureElement>(".main-view")!.hidden &&
      root.querySelector<FixtureElement>(".sub-view")!.hidden && !root.querySelector<FixtureElement>(".control-detail")!;
    root.querySelector<FixtureElement>(".handle")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    const keyboardOrder = configs.at(-1)!.controls!.map(({ entity }) => entity);
    root.querySelector<FixtureElement>(".controls-sortable")!.dispatchEvent(new CustomEvent("item-moved", {
      detail: { oldIndex: 1, newIndex: 0 },
    }));
    await Promise.resolve();
    const dragOrder = configs.at(-1)!.controls!.map(({ entity }) => entity);
    const rowOrder = [...root.querySelectorAll<FixtureElement>(".feature-title")].map(({ textContent }) => textContent);
    root.querySelector<FixtureElement>('[data-action="remove"]')!.click();
    root.querySelector<FixtureElement>('[data-action="edit"]')!.click();
    const remainingEntity = root.querySelector<FixtureElement>(".control-detail ha-form")!.data.entity;
    const positionPreserved = configs.every(({ features_position }) => features_position === "bottom");
    return { initiallyCollapsed, detailShown, savedFeature, listShown, keyboardOrder, dragOrder, rowOrder,
      remainingEntity, positionPreserved };
  });
  assert.equal(result.initiallyCollapsed, true);
  assert.equal(result.detailShown, true);
  assert.deepEqual(result.savedFeature, { type: "button", action_name: "Start" });
  assert.equal(result.listShown, true);
  assert.deepEqual(result.keyboardOrder, ["switch.desk", "button.start"]);
  assert.deepEqual(result.dragOrder, ["button.start", "switch.desk"]);
  assert.deepEqual(result.rowOrder, result.dragOrder);
  assert.equal(result.remainingEntity, "switch.desk");
  assert.equal(result.positionPreserved, true);
});

test("the position picker round-trips to the native layout and remembers inline in vertical mode", async () => {
  const result = await page.evaluate(async () => {
    const Card = (customElements.get("multi-entity-tile") as FixtureConstructor);
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const editor = await Card.getConfigElement();
    const config = {
      entity: "sensor.progress",
      controls: [
        { type: "native", entity: "button.start", features: [{ type: "button" }] },
        { type: "native", entity: "switch.desk", features: [{ type: "toggle" }] },
      ],
    };
    editor.setConfig(config);
    card.setConfig(config);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const root = editor.shadowRoot!;
    const picker = root.querySelector<FixtureElement>(".features-form")!;
    const content = root.querySelector<FixtureElement>(".content")!;
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      card.setConfig(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const layout = () => {
      const renderer = card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
      const { inline, below, columns } = renderer._featureLayout(renderer._config);
      return { inline: inline.map(({ entity }) => entity), below: below.map(({ entity }) => entity), columns };
    };
    const change = (form: FixtureElement, value: Record<string, unknown>) => form.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
    const defaultPosition = picker.data.features_position;
    change(picker, { features_position: "bottom" });
    const bottom = layout();
    change(picker, { features_position: "inline" });
    const inline = layout();
    const contentValue = { ...content.data };
    delete contentValue.features_position;
    const initialContentLayout = contentValue.content_layout;
    change(content, { ...contentValue, content_layout: "vertical" });
    const vertical = layout();
    const verticalPosition = picker.data.features_position;
    const field = window.requireFixture(picker.schema[0], "feature position field");
    const inlineDisabled = window.requireFixture(field.selector.select.options[1], "inline option").disabled;
    change(picker, { features_position: "bottom" });
    const countWhileVertical = published.length;
    change(content, { ...content.data, content_layout: "horizontal" });
    const restoredPosition = picker.data.features_position;
    return { defaultPosition, bottom, inline, vertical, verticalPosition, inlineDisabled, initialContentLayout,
      countWhileVertical, restoredPosition, restored: layout(), published };
  });
  assert.equal(result.defaultPosition, "inline");
  assert.equal(result.initialContentLayout, "horizontal");
  assert.deepEqual(result.bottom, { inline: [], below: ["button.start", "switch.desk"], columns: 1 });
  assert.deepEqual(result.inline, { inline: ["button.start"], below: ["switch.desk"], columns: 1 });
  assert.deepEqual(result.vertical, result.bottom);
  assert.equal(result.verticalPosition, "bottom");
  assert.equal(result.inlineDisabled, true);
  assert.equal(result.countWhileVertical, 3);
  assert.equal(result.restoredPosition, "inline");
  assert.deepEqual(result.restored, result.inline);
  assert.deepEqual(result.published.map(({ features_position }) => features_position),
    ["bottom", "inline", "inline", "inline"]);
  assert.deepEqual(result.published.map(({ vertical }) => vertical), [undefined, undefined, true, false]);
  assert.ok(result.published.every((config) => !Object.hasOwn(config, "content_layout")));
});

test("card applies an updated configuration even if its caller reuses the object", async () => {
  const iconEntity = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const config = { entity: "sensor.progress", icon_entity: "light.desk" };
    card.setConfig(config);
    await customElements.whenDefined("multi-entity-tile-renderer");
    config.icon_entity = "switch.desk";
    card.setConfig(config);
    return card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!._config.entity;
  });
  assert.equal(iconEntity, "switch.desk");
});

test("three-column layout leaves its stylesheet unchanged on subsequent renders", async () => {
  const writes = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const control = { type: "native", entity: "button.start", features: [{ type: "button" }] };
    card.setConfig({ entity: "sensor.progress", controls: Array(4).fill(control) });
    card.hass = window.makeHass();
    await customElements.whenDefined("multi-entity-tile-renderer");
    const renderer = card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const features = renderer.renderRoot.querySelector<FixtureElement>("hui-card-features")!;
    let writes = 0;
    Object.defineProperty(features, "style", {
      value: new Proxy(features.style, {
        get(style, key) {
          const value = Reflect.get(style, key);
          return typeof value === "function" ? value.bind(style) : value;
        },
        set(style, key, value) {
          if (key === "gridTemplateColumns") writes++;
          return Reflect.set(style, key, value);
        },
      }),
    });
    renderer.updated();
    return writes;
  });
  assert.equal(writes, 0);
});

test("native adapter preserves icon actions, state sources and distinct feature entities", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const config = {
      entity: "sensor.progress", icon_entity: "light.desk", more_info_entity: "button.start",
      states: [{ entity: "sensor.progress" }, { entity: "switch.desk", label: "Extra" }],
      controls: [{ type: "native", entity: "button.start", features: [{ type: "button" }] }],
    };
    card.setConfig(config);
    const hass = window.makeHass();
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const native = card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    card.setConfig(structuredClone(config));
    const initialWrites = native.hassWrites;
    for (let index = 0; index < 10_000; index++) {
      card.hass = { ...hass, states: { ...hass.states, "sensor.unrelated": { entity_id: "sensor.unrelated", state: String(index) } } };
    }
    const unrelatedWrites = native.hassWrites - initialWrites;
    card.hass = { ...hass, states: { ...hass.states, "sensor.progress": { entity_id: "sensor.progress", state: "40" } } };
    return {
      native: native._config, unrelatedWrites,
      relevantWrites: native.hassWrites - initialWrites,
      sameRenderer: native === card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!,
      displays: [...native.renderRoot.querySelectorAll<FixtureElement>("state-display")].map((node) => node.stateObj!.state),
    };
  });
  assert.equal(result.native.entity, "light.desk");
  assert.deepEqual(result.native.icon_tap_action, { action: "toggle" });
  assert.deepEqual(result.native.tap_action, { action: "more-info", entity: "button.start" });
  const first = result.native.features?.[0];
  assert.ok(first);
  assert.equal(first.entity, "button.start");
  assert.deepEqual(first.feature, { type: "button" });
  assert.deepEqual(result.displays, ["40", "off"]);
  assert.equal(result.unrelatedWrites, 0);
  assert.equal(result.relevantWrites, 1);
  assert.equal(result.sameRenderer, true);
});

test("alternate state displays keep their entity bindings when a state disappears and returns", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const hass = window.makeHass();
    card.setConfig({ entity: "light.desk", states: [{ entity: "sensor.progress" }, { entity: "switch.desk" }] });
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const renderer = window.requireFixture(card.shadowRoot.querySelector("multi-entity-tile-renderer"), "renderer");
    const slots = Array.from(renderer.renderRoot.querySelectorAll<HTMLElement>(".state-value"));
    const firstDisplays = slots.map((slot) => slot.querySelector("state-display"));
    const snapshot = () => slots.map((slot) => {
      const stateObj = slot.querySelector("state-display")?.stateObj;
      return stateObj ? [stateObj.entity_id, stateObj.state] : null;
    });
    const initial = snapshot();
    const states = { ...hass.states };
    delete states["sensor.progress"];
    card.hass = { ...hass, states };
    const missing = snapshot();
    card.hass = { ...hass, states: { ...hass.states, "sensor.progress": { entity_id: "sensor.progress", state: "75" } } };
    const restored = snapshot();
    const reused = slots.every((slot, index) => slot.querySelector("state-display") === firstDisplays[index]);
    return { initial, missing, restored, reused };
  });
  assert.deepEqual(result, {
    initial: [["sensor.progress", "off"], ["switch.desk", "off"]],
    missing: [null, ["switch.desk", "off"]],
    restored: [["sensor.progress", "75"], ["switch.desk", "off"]],
    reused: true,
  });
});

test("the adapter distinguishes default, native, empty and hidden state sources", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    card.hass = window.makeHass();
    await customElements.whenDefined("multi-entity-tile-renderer");
    const base = { entity: "sensor.progress", icon_entity: "light.desk", title_entity: "sensor.missing" };
    const inspect = (options: Partial<CardConfig>) => {
      card.setConfig({ ...base, ...options });
      const tile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
      const displays = Array.from(tile.renderRoot.querySelectorAll("state-display"), (display) =>
        [display.stateObj?.entity_id, display.content]);
      const { name, hide_state, state_content } = tile._config;
      return { name, hide_state, state_content, displays };
    };
    return {
      fallback: inspect({ state_content: ["progress", "last_changed"], name: "Progress" }),
      native: inspect({ states: [{ entity: "light.desk", attribute: "brightness" }], name: { type: "entity" } }),
      empty: inspect({ states: [] }),
      hidden: inspect({ hide_state: true }),
    };
  });
  assert.deepEqual(result.fallback.displays, [
    ["sensor.progress", ["progress"]], ["sensor.progress", ["last_changed"]],
  ]);
  assert.equal(result.fallback.name, "Progress");
  assert.equal(result.fallback.hide_state, true);
  assert.deepEqual(result.native, {
    name: "sensor.missing", hide_state: false, state_content: ["brightness"], displays: [],
  });
  for (const state of [result.empty, result.hidden]) {
    assert.equal(state.hide_state, true);
    assert.deepEqual(state.displays, []);
  }
});

test("state visibility filters hidden updates and changes the secondary line without remounting controls", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const visibility = [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }];
    const progress = { entity: "sensor.progress", visibility, label: "Progress" };
    const config: CardConfig = {
      entity: "light.desk", time_format: "24",
      states: [progress, { entity: "light.desk", attribute: "brightness", visibility }, progress],
      controls: [{ type: "toggle", entity: "switch.desk" }],
    };
    card.setConfig(config);
    let hass = window.makeHass();
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const first = tile();
    const control = first.renderRoot.querySelector("multi-entity-tile-feature");
    const observer = card.shadowRoot.querySelector("multi-entity-tile-visibility")!;
    const snapshot = () => Array.from(tile().renderRoot.querySelectorAll("state-display"), (display) =>
      [display.stateObj?.state, display.content?.[0] ?? null, display.timeFormat]);
    const update = (entity_id: string, state: string) => {
      hass = { ...hass, states: { ...hass.states, [entity_id]: { entity_id, state } } };
      card.hass = hass;
    };
    const empty = () => tile()._config.hide_state && !tile().renderRoot.querySelector('[slot="secondary"]');
    const hidden = empty();
    const writes = first.hassWrites;
    const initial = observer.hass;
    for (let i = 0; i < 1000; i++) update("sensor.progress", String(i));
    update("sensor.other", "off");
    const skipped = first.hassWrites === writes && observer.hass === initial;
    card.preview = true;
    const preview = snapshot();
    card.preview = false;
    const restored = empty();
    update("sensor.progress", "42");
    update("lock.desk", "unlocked");
    const visible = snapshot();
    const line = first.renderRoot.querySelector('[slot="secondary"]');
    const labels = line?.textContent;
    const before = first.hassWrites;
    update("sensor.progress", "43");
    const refreshed = snapshot();
    const cached = first.hassWrites === before + 1 && line === first.renderRoot.querySelector('[slot="secondary"]');
    update("lock.desk", "locked");
    const hiddenAgain = empty();
    card.setConfig(structuredClone(config));
    const retained = first === tile() && !!control && control === tile().renderRoot.querySelector("multi-entity-tile-feature") &&
      card.shadowRoot.querySelectorAll("multi-entity-tile-visibility").length === 1 &&
      observer === card.shadowRoot.querySelector("multi-entity-tile-visibility");
    card.setConfig({ ...config, hide_state: true });
    card.preview = true;
    const forcedHidden = empty() && !card.shadowRoot.querySelector("multi-entity-tile-visibility");
    card.remove();
    return { hidden, skipped, preview, restored, visible, labels, refreshed, cached, hiddenAgain, retained, forcedHidden };
  });
  const fields = (value: string) => [[value, null, "24"], ["off", "brightness", "24"], [value, null, "24"]];
  assert.deepEqual(result, {
    hidden: true, skipped: true, preview: fields("999"), restored: true, visible: fields("42"),
    labels: "Progress  ·  · Progress ", refreshed: fields("43"), cached: true, hiddenAgain: true,
    retained: true, forcedHidden: true,
  });
});

test("dynamic state content survives native secondary slot replacement and preserves HA nodes", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const entity = "light.desk";
    card.setConfig({ entity, states: [{ entity, visibility: [{ condition: "state", state: "on" }] }] });
    card.hass = window.makeHass();
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const info = window.requireFixture(tile.renderRoot.querySelector("ha-tile-info"), "Tile info");
    const replaceSlot = () => {
      const slot = document.createElement("span");
      slot.slot = "secondary";
      const marker = document.createComment("HA");
      slot.append(marker);
      info.replaceChildren(slot);
      tile.updated();
      return () => [slot.lastChild === marker, slot.querySelectorAll("state-display").length];
    };
    const first = replaceSlot();
    card.preview = true;
    const visible = first();
    const current = replaceSlot();
    const replaced = current();
    card.preview = false;
    const hidden = current();
    card.preview = true;
    return { visible, replaced, hidden, restored: current() };
  });
  assert.deepEqual(result, { visible: [true, 1], replaced: [true, 1], hidden: [true, 0], restored: [true, 1] });
});

test("fallback state visibility honors implicit entities, indeterminate negation and decisive groups", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const unknown = { condition: "template" };
    const current = { condition: "state", state: "off" };
    const no = { condition: "state", state: "on" };
    const entity = "light.desk";
    const conditional = (label: string, condition: VisibilityCondition) => ({ entity, label, visibility: [condition] });
    card.setConfig({ entity, states: [
      { entity, visibility: [current] },
      { entity: "lock.desk", visibility: [current] },
      conditional("Unknown", { condition: "not", conditions: [unknown] }),
      conditional("Or", { condition: "or", conditions: [unknown, current] }),
      conditional("And", { condition: "not", conditions: [{ condition: "and", conditions: [unknown, no] }] }),
      { entity: "sensor.progress", visibility: [] },
    ] });
    await customElements.whenDefined("multi-entity-tile-renderer");
    card.hass = window.makeHass();
    const tile = window.requireFixture(card.shadowRoot.querySelector("multi-entity-tile-renderer"), "renderer");
    const snapshot = () => Array.from(tile.renderRoot.querySelectorAll("state-display"), (d) => d.stateObj?.entity_id);
    const initial = snapshot();
    const text = tile.renderRoot.querySelector('[slot="secondary"]')?.textContent;
    card.preview = true;
    const preview = snapshot();
    card.preview = false;
    return { initial, text, preview, restored: snapshot() };
  });
  const light = "light.desk";
  const initial = [light, light, light, "sensor.progress"];
  assert.deepEqual(result, {
    initial, text: " · Or  · And  · ", preview: [light, "lock.desk", light, light, light, "sensor.progress"], restored: initial,
  });
});

test("native visibility shares state and control observers only for matching context", async () => {
  const result = await page.evaluate(async () => {
    let enabled = true;
    let evaluations = 0;
    const native = window.installNativeVisibility(([condition], hass, entity) => {
      evaluations++;
      return enabled && !!entity && hass.states[entity]?.state === condition.state;
    });
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const visibility = [{ condition: "state", state: "on" }];
    const shared = { entity: "switch.desk", visibility };
    const state = { entity: "light.desk", visibility };
    const hass = window.makeHass();
    window.requireFixture(hass.states[shared.entity], shared.entity).state = "on";
    card.hass = hass;
    card.setConfig({ entity: "sensor.progress", states: [state, shared], controls: [{ ...shared, type: "toggle" }] });
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const snapshot = () => ({
      listeners: native.listenerCount, features: tile()._config.features?.length,
      fields: Array.from(tile().renderRoot.querySelectorAll("state-display"), (d) => d.stateObj?.entity_id),
    });
    const initial = snapshot();
    const first = tile();
    evaluations = 0;
    card.hass = { ...hass, states: { ...hass.states, [state.entity]: { entity_id: state.entity, state: "on" } } };
    const both = snapshot();
    const selective = first === tile() && evaluations === 1 && first.hassWrites === 2;
    enabled = false;
    native.notify();
    await Promise.resolve();
    const disabled = snapshot();
    enabled = true;
    native.notify();
    await Promise.resolve();
    const restored = snapshot();
    card.setConfig({ entity: state.entity, states: [{ entity: state.entity }] });
    const reset = snapshot();
    card.remove();
    return { initial, both, selective, disabled, restored, reset };
  });
  const both = { listeners: 2, features: 1, fields: ["light.desk", "switch.desk"] };
  assert.deepEqual(result, {
    initial: { ...both, fields: ["switch.desk"] }, both, selective: true,
    disabled: { listeners: 2, features: 0, fields: [] }, restored: both,
    reset: { listeners: 0, features: 0, fields: [] },
  });
});

test("feature wrapper applies props before configuration and retains a legacy icon", async () => {
  const result = await page.evaluate(async () => {
    document.createElement("multi-entity-tile") as FixtureElement;
    await customElements.whenDefined("multi-entity-tile-feature");
    const feature = document.createElement("multi-entity-tile-feature") as FixtureElement;
    const hass = window.makeHass();
    feature.hass = hass;
    feature.color = "blue";
    feature.position = "inline";
    feature.setConfig({ entity: "button.start", feature: { type: "button" } });
    const native = feature.shadowRoot!.lastElementChild as FixtureElement;
    feature.setConfig({
      entity: "button.start", control: { type: "button", entity: "button.start", icon: "mdi:play", label: 1 },
    });
    const button = feature.shadowRoot!.lastElementChild as FixtureElement;
    const icon = button.firstElementChild;
    feature.hass = { ...hass };
    return { applied: native.hass === hass && native.color === "blue" && native.position === "inline",
      sameIcon: !!icon && button.firstElementChild === icon };
  });
  assert.deepEqual(result, { applied: true, sameIcon: true });
});

function assertMessages(messages: (string | undefined)[], patterns: RegExp[]) {
  assert.equal(messages.length, patterns.length);
  patterns.forEach((pattern, index) => {
    const message = messages[index];
    assert.ok(message, `Expected a validation error for case ${index}`);
    assert.match(message, pattern);
  });
}

test("reports malformed identifiers and feature lists as configuration errors", async () => {
  const messages = await page.evaluate(() => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    return [
      null,
      { entity: ["sensor.progress"] },
      { entity: "sensor.progress", features: {} },
      {
        entity: "sensor.progress",
        controls: [{ type: "native", entity: "button.start", features: [{ type: "button" }], visibility: "locked" }],
      },
    ].map((config) => {
      try {
        card.setConfig(config);
      } catch (error) {
        return (error instanceof Error ? error.message : String(error));
      }
    });
  });
  assertMessages(messages, [/configuration/, /entity/, /features/, /visibility/]);
});

test("saved card types and runtime validation both reject incomplete entries", async () => {
  const messages = await page.evaluate(() => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const entity = "light.desk";
    const invalid: CardConfig[] = [
      // @ts-expect-error A displayed state requires an entity.
      { entity, states: [{ attribute: "brightness" }] },
      // @ts-expect-error State visibility requires a list of condition objects.
      { entity, states: [{ entity, visibility: "on" }] },
      // @ts-expect-error Null is not a visibility condition.
      { entity, states: [{ entity, visibility: [null] }] },
      // @ts-expect-error hide_unknown must be a boolean.
      { entity, states: [{ entity, hide_unknown: "true" }] },
      // @ts-expect-error hide_unavailable must be a boolean.
      { entity, states: [{ entity, hide_unavailable: 1 }] },
      // @ts-expect-error Native controls require features.
      { entity, controls: [{ type: "native", entity }] },
      // @ts-expect-error The feature list must be non-empty.
      { entity, controls: [{ type: "native", entity, features: [] }] },
      // @ts-expect-error An action requires perform_action.
      { entity, controls: [{ type: "action", entity }] },
      // @ts-expect-error Unknown control types cannot be published.
      { entity, controls: [{ type: "other", entity }] },
    ];
    return invalid.map((config) => {
      try {
        card.setConfig(config);
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
      return "";
    });
  });
  assertMessages(messages, [/states/, /visibility/, /visibility/, /hide_unknown/, /hide_unavailable/, /native feature/, /native feature/, /domain\.action/, /Invalid control type/]);
});

test("legacy controls dispatch the correct services and more-info target alongside native features", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const config: CardConfig = {
      entity: "sensor.progress",
      controls: [
        { entity: "button.start" },
        { type: "button", entity: "button.start" },
        { type: "native", entity: "light.desk", features: [{ type: "toggle" }] },
        { type: "toggle", entity: "lock.desk" },
        { type: "action", entity: "light.desk", perform_action: "light.turn_on", data: { brightness: 120 } },
        { type: "more-info", entity: "sensor.progress" },
      ],
    };
    const hass = window.makeHass();
    const calls: unknown[][] = [];
    const targets: string[] = [];
    hass.callService = async (...args) => { calls.push(args); };
    card.addEventListener("hass-more-info", ({ detail }) => targets.push(detail.entityId));
    card.setConfig(config);
    card.hass = hass;
    const host = document.createElement("div");
    host.style.width = "300px";
    host.append(card);
    document.body.append(host);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const renderer = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const wrappers = Array.from(renderer.shadowRoot.querySelectorAll<FixtureElement>("multi-entity-tile-feature"));
    for (const wrapper of wrappers) wrapper.shadowRoot.querySelector("ha-control-button")?.click();
    const wrapper = window.requireFixture(wrappers[2], "native feature wrapper");
    const native = window.requireFixture(wrapper.shadowRoot.querySelector("hui-card-feature"), "native feature");

    // Verify rendered ha-control-button stretches beyond its 40px default to match its grid column across layouts.
    const measureLayout = (extra: Partial<CardConfig>) => {
      card.setConfig({ ...config, ...extra });
      const active = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
      const featuresEl = active.renderRoot.querySelector<FixtureElement>('hui-card-features[slot="features"]')!;
      const cols = featuresEl.columns;
      if (cols === 2) featuresEl.style.gridTemplateColumns = "repeat(2, minmax(0px, 1fr))";
      const legacyButtons = Array.from(active.renderRoot.querySelectorAll<FixtureElement>("multi-entity-tile-feature"))
        .flatMap((item) => {
          const button = item.shadowRoot.querySelector("ha-control-button");
          return button ? [{ item, button }] : [];
        });
      return {
        count: legacyButtons.length,
        allFillColumn: legacyButtons.every(({ item, button }) => {
          const colWidth = Math.round(item.getBoundingClientRect().width);
          const btnWidth = Math.round(button.getBoundingClientRect().width);
          return colWidth > 40 && btnWidth === colWidth;
        }),
      };
    };
    const layouts = {
      inline: measureLayout({ features_position: "inline", features_columns: 3 }),
      bottom: measureLayout({ features_position: "bottom", features_columns: 2 }),
      vertical: measureLayout({ vertical: true, features_columns: 2 }),
    };
    host.remove();
    return { calls, targets, native: native.context.entity_id, layouts };
  });
  assert.deepEqual(result, {
    calls: [
      ["button", "press", {}, { entity_id: "button.start" }],
      ["button", "press", {}, { entity_id: "button.start" }],
      ["lock", "unlock", {}, { entity_id: "lock.desk" }],
      ["light", "turn_on", { brightness: 120 }, { entity_id: "light.desk" }],
    ],
    targets: ["sensor.progress"],
    native: "light.desk",
    layouts: {
      inline: { count: 5, allFillColumn: true },
      bottom: { count: 5, allFillColumn: true },
      vertical: { count: 5, allFillColumn: true },
    },
  });
});

test("the legacy toggle editor filters incomplete service domains and refreshes the selector", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    const hass = window.makeHass();
    editor.hass = hass;
    editor.setConfig({ entity: "light.desk", controls: [{ type: "toggle", entity: "switch.desk" }] });
    const edit = editor.shadowRoot.querySelector<HTMLElement>('.entries [data-action="edit"]');
    window.requireFixture(edit, "toggle editor button").click();
    const field = editor.shadowRoot.querySelector<FixtureElement>(".control-detail ha-form");
    const selector = () => window.requireFixture(field?.schema[0], "toggle entity field").selector;
    const initial = selector();
    editor.hass = { ...hass, services: { switch: { turn_on: {}, turn_off: {} }, fan: { turn_on: {} }, light: {} } };
    const filtered = selector();
    editor.hass = { ...hass, services: { fan: { turn_on: {}, turn_off: {} } } };
    return { initial, filtered, refreshed: selector() };
  });
  assert.deepEqual(result, {
    initial: { entity: {} },
    filtered: { entity: { filter: [{ domain: ["lock", "switch"] }] } },
    refreshed: { entity: { filter: [{ domain: ["lock", "fan"] }] } },
  });
});

test("legacy toggles stay disabled without a matching command and recover on state changes", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const hass = window.makeHass();
    const calls: unknown[][] = [];
    hass.callService = async (...args) => { calls.push(args); };
    const entities = ["lock.desk", "switch.desk"];
    card.setConfig({ entity: "sensor.progress", controls: entities.map((entity) => ({ type: "toggle", entity })) });
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const buttons = Array.from(tile.shadowRoot.querySelectorAll<FixtureElement>("multi-entity-tile-feature"),
      (feature) => feature.shadowRoot.querySelector("ha-control-button")!);
    const update = (lock: string, power: string) => {
      card.hass = { ...hass, states: { ...hass.states,
        "lock.desk": { entity_id: "lock.desk", state: lock },
        "switch.desk": { entity_id: "switch.desk", state: power },
      } };
      const disabled = buttons.map((button) => button.disabled);
      for (const button of buttons) button.click();
      return disabled;
    };
    return { blocked: update("on", "unavailable"), ready: update("unlocked", "on"), calls };
  });
  assert.deepEqual(result, {
    blocked: [true, true], ready: [false, false],
    calls: [["lock", "lock", {}, { entity_id: "lock.desk" }], ["switch", "turn_off", {}, { entity_id: "switch.desk" }]],
  });
});

test("card updates conditional controls dynamically, deduplicates observers and honors preview mode", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    const visibility = [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }];
    card.setConfig({
      entity: "lock.desk",
      controls: [
        { type: "native", entity: "lock.desk", features: [{ type: "lock-commands" }] },
        { type: "native", entity: "button.start", features: [{ type: "button" }], visibility },
        { type: "native", entity: "button.start", features: [{ type: "button" }], visibility },
        { type: "native", entity: "button.start", features: [{ type: "button" }], visibility },
      ],
    });
    const hass = window.makeHass();
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const getRenderer = () => card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const getObserver = () => card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-visibility")!;
    const featureCount = () => getRenderer()._config.features!.length;
    const renderer = getRenderer();
    const observer = getObserver();
    const observerCount = card.shadowRoot!.querySelectorAll<FixtureElement>("multi-entity-tile-visibility").length;
    const lockedCount = featureCount();
    const lockedRows = card.getGridOptions().rows;

    let cardUpdates = 0;
    card.addEventListener("card-updated", () => { cardUpdates++; });
    const writesBefore = renderer.hassWrites;
    for (let i = 0; i < 1000; i++) {
      card.hass = { ...hass, states: { ...hass.states, "sensor.other": { entity_id: "sensor.other", state: String(i) } } };
    }
    const unrelatedWrites = renderer.hassWrites - writesBefore;
    const sameRenderer = renderer === getRenderer();

    card.hass = { ...hass, states: { ...hass.states, "lock.desk": { entity_id: "lock.desk", state: "unlocked" } } };
    const unlockedCount = featureCount();
    const unlockedRows = card.getGridOptions().rows;
    const unlockedRenderer = getRenderer();
    card.preview = true;
    const previewKeepsVisibleRenderer = unlockedRenderer === getRenderer() && getRenderer().inert;
    card.preview = false;

    card.hass = { ...hass, states: { ...hass.states, "lock.desk": { entity_id: "lock.desk", state: "locked" } } };
    const relockedCount = featureCount();

    card.preview = true;
    const previewCount = featureCount();
    card.preview = false;
    const afterPreviewCount = featureCount();
    const sameObserver = observer === getObserver();
    card.remove();
    return {
      observerCount, lockedCount, lockedRows, unrelatedWrites, unlockedCount, unlockedRows,
      sameRenderer, sameObserver, previewKeepsVisibleRenderer, relockedCount, previewCount, afterPreviewCount, cardUpdates,
    };
  });
  assert.deepEqual(result, {
    observerCount: 1,
    lockedCount: 1,
    lockedRows: 1,
    unrelatedWrites: 0,
    unlockedCount: 4,
    unlockedRows: 2,
    sameRenderer: true,
    sameObserver: true,
    previewKeepsVisibleRenderer: true,
    relockedCount: 1,
    previewCount: 4,
    afterPreviewCount: 1,
    cardUpdates: 4,
  });
});

test("hidden control updates skip the Tile until preview or visibility restores the latest state", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const visibility = [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }];
    const hidden = (entity: string) => ({ type: "more-info", entity, visibility });
    const shared = ["light.desk", "light.icon", "light.title", "light.info", "sensor.progress", "button.start"];
    card.setConfig({
      entity: shared[0], icon_entity: shared[1], title_entity: shared[2], more_info_entity: shared[3],
      states: [{ entity: shared[4] }],
      controls: [hidden("switch.desk"), ...shared.map(hidden), { entity: shared[5], type: "button" }],
    });
    let hass = window.makeHass();
    const update = (entity_id: string, state: string) => {
      hass = { ...hass, states: { ...hass.states, [entity_id]: { entity_id, state } } };
      card.hass = hass;
    };
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const observer = card.shadowRoot.querySelector("multi-entity-tile-visibility")!;
    const initial = tile();
    const before = initial.hassWrites;
    for (let i = 0; i < 1000; i++) update("switch.desk", String(i));
    const skipped = tile() === initial && initial.hassWrites === before && observer.hass === initial.hass;
    for (const id of shared) update(id, "on");
    const sharedWrites = initial.hassWrites - before;
    update("switch.desk", "on");
    card.preview = true;
    const preview = tile();
    const latestInPreview = preview.hass === hass && preview.inert;
    update("switch.desk", "off");
    const previewUpdates = preview.hass === hass && preview.hassWrites === 2;
    card.preview = false;
    const restored = tile();
    update("switch.desk", "on");
    const filteredAgain = restored.hassWrites === 1;
    update("lock.desk", "unlocked");
    const visible = tile();
    const latestWhenShown = visible !== restored && visible.hass === hass && visible.hassWrites === 1;
    update("switch.desk", "off");
    const refreshed = visible === tile() && visible.hassWrites === 2 && visible.hass === hass;
    const retained = observer === card.shadowRoot.querySelector("multi-entity-tile-visibility");
    card.remove();
    return { skipped, sharedWrites, latestInPreview, previewUpdates, filteredAgain, latestWhenShown, refreshed, retained };
  });
  assert.deepEqual(result, {
    skipped: true, sharedWrites: 6, latestInPreview: true, previewUpdates: true,
    filteredAgain: true, latestWhenShown: true, refreshed: true, retained: true,
  });
});

test("native observers evaluate only their dependencies and batch pending listener changes", async () => {
  const result = await page.evaluate(async () => {
    const evaluations: [number, number, number] = [0, 0, 0];
    let scheduled = false;
    const native = window.installNativeVisibility(([condition], hass, context) => {
      if (context) {
        evaluations[0]++;
        return window.requireFixture(hass.states[context], context).state === "on";
      }
      if (condition.condition === "location") {
        evaluations[1]++;
        return scheduled;
      }
      evaluations[2]++;
      return window.requireFixture(hass.states["sensor.progress"], "sensor.progress").state === "50";
    });
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const current = { type: "toggle", entity: "switch.desk", visibility: [{ condition: "state", state: "on" }] };
    card.setConfig({ entity: "light.desk", controls: [
      current, current,
      { entity: "button.start", visibility: [{ condition: "location" }] },
      { entity: "button.start", visibility: [{ condition: "and", conditions: [
        { condition: "numeric_state", entity: "sensor.progress", above: "input_number.low", below: "input_number.high" },
      ] }] },
    ] });
    let hass = window.makeHass();
    const update = (entity_id: string, state: string) => {
      hass = { ...hass, states: { ...hass.states, [entity_id]: { entity_id, state } } };
      card.hass = hass;
    };
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const features = () => tile()._config.features!.length;
    evaluations.fill(0);
    const initial = tile();
    update("sensor.other", "1");
    update("person.test", "home");
    update("input_number.low", "5");
    update("input_number.high", "55");
    const unchanged = initial === tile() && initial.hassWrites === 1;
    const limits = [...evaluations];
    update("switch.desk", "on");
    const immediate = features();
    await Promise.resolve();
    const afterTick = [...evaluations];
    hass = { ...hass, user: { id: "user-2" } };
    card.hass = hass;
    const common = [...evaluations];
    const updatedContext = tile().hass === hass;
    scheduled = true;
    native.notify();
    const pending = features();
    evaluations.fill(0);
    update("sensor.progress", "50");
    const combined = features();
    const combinedTile = tile();
    await Promise.resolve();
    const combinedOnce = combinedTile === tile() && combinedTile.hassWrites === 1;
    const merged = [...evaluations];
    scheduled = false;
    native.notify();
    scheduled = true;
    native.notify();
    await Promise.resolve();
    const batched = tile() === combinedTile;
    const settled = [...evaluations];
    card.remove();
    return { unchanged, limits, immediate, afterTick, common, updatedContext, pending, combined,
      combinedOnce, merged, batched, settled };
  });
  assert.deepEqual(result, {
    unchanged: true, limits: [0, 1, 2], immediate: 2, afterTick: [1, 1, 2], common: [2, 2, 3],
    updatedContext: true, pending: 2, combined: 4, combinedOnce: true, merged: [0, 0, 1],
    batched: true, settled: [2, 2, 3],
  });
});

test("visible controls retain their own feature type and entity when a middle control is hidden", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    card.setConfig({
      entity: "sensor.progress",
      controls: [
        { type: "native", entity: "switch.desk", features: [{ type: "toggle" }] },
        {
          type: "native", entity: "light.desk", features: [{ type: "light-brightness" }],
          visibility: [{ condition: "state", entity_id: "switch.desk", state: "on" }],
        },
        { type: "native", entity: "button.start", features: [{ type: "button" }] },
      ],
    });
    const hass = window.makeHass();
    const setSwitch = (state: string) => {
      card.hass = { ...hass, states: { ...hass.states, "switch.desk": { entity_id: "switch.desk", state } } };
    };
    const controlBindings = () => {
      const renderer = card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
      return Array.from(renderer.renderRoot.querySelectorAll<FixtureElement>("multi-entity-tile-feature"), (wrapper) => {
        const widget = wrapper.shadowRoot!.querySelector<FixtureElement>("hui-card-feature")!;
        return [widget.context.entity_id, widget.feature.type];
      });
    };
    setSwitch("on");
    await customElements.whenDefined("multi-entity-tile-renderer");
    const initial = controlBindings();
    setSwitch("off");
    const hidden = controlBindings();
    setSwitch("on");
    return { initial, hidden, restored: controlBindings() };
  });
  const visible = [["switch.desk", "toggle"], ["light.desk", "light-brightness"], ["button.start", "button"]];
  assert.deepEqual(result.initial, visible);
  assert.deepEqual(result.hidden, [["switch.desk", "toggle"], ["button.start", "button"]]);
  assert.deepEqual(result.restored, visible);
});

test("a pending legacy action keeps its button disabled across visibility changes", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    const legacy = { entity: "button.start" };
    card.setConfig({
      entity: "switch.desk",
      controls: [
        legacy,
        {
          type: "native", entity: "light.desk", features: [{ type: "light-brightness" }],
          visibility: [{ condition: "state", entity_id: "switch.desk", state: "on" }],
        },
        legacy,
      ],
    });
    const hass = window.makeHass();
    const calls: unknown[][] = [];
    let rejectCall: ((reason: Error) => void) | undefined;
    hass.callService = (...args) => {
      calls.push(args);
      return new Promise((_, reject) => { rejectCall = reject; });
    };
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const mountedButtons = () => Array.from(
      card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!.shadowRoot!.querySelectorAll<FixtureElement>("multi-entity-tile-feature"),
      (wrapper) => wrapper.shadowRoot!.querySelector<FixtureElement>("ha-control-button")!,
    ).filter(Boolean);
    const originalButton = window.requireFixture(mountedButtons()[0], "original button");
    originalButton.click();
    const immediatelyDisabled = originalButton.disabled;
    card.hass = { ...hass, states: { ...hass.states, "switch.desk": { entity_id: "switch.desk", state: "on" } } };
    const [replacement, otherButton] = mountedButtons();
    if (!replacement || !otherButton) throw new Error("Expected both buttons after the visibility change");
    const disabledDuringCall = [replacement.disabled, otherButton.disabled];
    replacement.click();
    rejectCall!(new Error("Service failed"));
    await Promise.resolve();
    return { immediatelyDisabled, disabledDuringCall, reenabled: !replacement.disabled, calls };
  });
  assert.equal(result.immediatelyDisabled, true);
  assert.deepEqual(result.disabledDuringCall, [true, false]);
  assert.equal(result.reenabled, true);
  assert.deepEqual(result.calls, [["button", "press", {}, { entity_id: "button.start" }]]);
});

test("visibility fallback evaluates numeric_state, user, logical groups and current entity", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    card.setConfig({
      entity: "sensor.progress",
      controls: [
        {
          type: "native", entity: "switch.desk", features: [{ type: "toggle" }],
          visibility: [
            { condition: "state", state: "on" },
            { condition: "numeric_state", entity_id: "sensor.progress", above: 10, below: 90 },
            { condition: "user", users: ["user-1"] },
            { condition: "not", conditions: [{ condition: "state", entity_id: "lock.desk", state: "jammed" }] },
            {
              condition: "or",
              conditions: [
                { condition: "state", entity_id: "light.desk", state: "on" },
                { condition: "state", entity_id: "lock.desk", state_not: "unlocked" },
              ],
            },
          ],
        },
      ],
    });
    const hass = window.makeHass();
    hass.states["sensor.progress"] = { entity_id: "sensor.progress", state: "50" };
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const featureCount = () => card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!._config.features!.length;
    const whileSwitchOff = featureCount();
    card.hass = { ...hass, states: { ...hass.states, "switch.desk": { entity_id: "switch.desk", state: "on" } } };
    const whileAllMet = featureCount();
    card.hass = { ...hass, user: { id: "other-user" }, states: { ...hass.states, "switch.desk": { entity_id: "switch.desk", state: "on" } } };
    const wrongUser = featureCount();
    card.remove();
    return { whileSwitchOff, whileAllMet, wrongUser };
  });
  assert.deepEqual(result, { whileSwitchOff: 0, whileAllMet: 1, wrongUser: 0 });
});

test("fallback only shows determinate results through nested groups, except in preview", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const unknown = { condition: "template", value_template: "{{ true }}" };
    const yes = { condition: "state", entity_id: "lock.desk", state: "locked" };
    const no = { ...yes, state: "unlocked" };
    const group = (condition: string, ...conditions: VisibilityCondition[]) => ({ condition, conditions });
    const controls = Object.entries({
      unknown, yes, no,
      unknown_not: group("not", unknown),
      unknown_double_not: group("not", group("not", unknown)),
      unknown_and: group("and", yes, unknown),
      unknown_or: group("or", no, unknown),
      unknown_nested: group("not", group("or", unknown, no)),
      known_or: group("or", unknown, yes),
      known_false_and: group("not", group("and", unknown, no)),
      known_not: group("not", no, no),
      known_false_not: group("not", no, yes),
      screen: { condition: "screen", media_query: "(min-width: 1px)" },
    }).map(([id, condition]) => ({ type: "more-info", entity: `sensor.${id}`, visibility: [condition] }));
    card.setConfig({ entity: "light.desk", controls });
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const visible = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!
      ._config.features!.map(({ entity }) => entity);
    const beforeHass = visible();
    card.hass = window.makeHass();
    const normal = visible();
    card.preview = true;
    const preview = visible();
    card.preview = false;
    const restored = visible();
    card.remove();
    return { beforeHass, normal, preview, restored, all: controls.map(({ entity }) => entity) };
  });
  assert.deepEqual(result.beforeHass, []);
  assert.deepEqual(result.normal, ["sensor.yes", "sensor.known_or", "sensor.known_false_and", "sensor.known_not", "sensor.screen"]);
  assert.deepEqual(result.preview, result.all);
  assert.deepEqual(result.restored, result.normal);
});

test("fallback preserves state precedence over state_not in saved conditions", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const matches = { condition: "state", entity_id: "lock.desk", state: "locked", state_not: "locked" };
    const misses = { ...matches, state: ["unlocked"], state_not: ["unlocked"] };
    const conditions = [matches, misses].flatMap((item) => [item, { condition: "not", conditions: [item] }]);
    card.setConfig({
      entity: "light.desk",
      controls: conditions.map((item) => ({ type: "toggle", entity: "switch.desk", visibility: [item] })),
    });
    const hass = window.makeHass();
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const visible = () => [...card.shadowRoot.querySelectorAll("multi-entity-tile-visibility")].map((item) => item.visible);
    const locked = visible();
    card.hass = { ...hass, states: { ...hass.states, "lock.desk": { entity_id: "lock.desk", state: "unlocked" } } };
    const unlocked = visible();
    card.remove();
    return { locked, unlocked };
  });
  assert.deepEqual(result, { locked: [true, false, false, true], unlocked: [false, true, true, false] });
});

test("fallback hides controls with malformed conditions or missing inputs, even under negation", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const numeric = { condition: "numeric_state", entity_id: "sensor.progress" };
    const invalid = [
      {}, { condition: "not" }, { condition: "and", conditions: [] }, { condition: "or", conditions: [null] },
      { condition: "screen" }, { condition: "user", users: [] },
      { condition: "state", entity_id: "sensor.missing", state: "on" },
      { condition: "state", entity_id: "lock.desk", state: null, state_not: "locked" },
      { condition: "state", entity_id: "lock.desk", state: ["locked", 1], state_not: "unlocked" },
      { condition: "state", entity_id: "lock.desk", state_not: null },
      { condition: "state", entity_id: null, state: "off" },
      { condition: "state", state: [] }, { condition: "state", entity_id: ["switch.desk", ""], state: "on" },
      numeric, { ...numeric, above: "" }, { ...numeric, below: "input_number.missing" },
      { ...numeric, above: "sensor.offline" }, { ...numeric, entity_id: "sensor.offline", below: 10 },
    ];
    const conditions = invalid.flatMap((item) => [item, { condition: "not", conditions: [item] }]);
    card.setConfig({
      entity: "light.desk",
      controls: conditions.map((condition) => ({
        type: "toggle", entity: "switch.desk", visibility: [condition],
      })),
    });
    const hass = window.makeHass();
    window.requireFixture(hass.states["sensor.progress"], "sensor.progress").state = "1";
    hass.states["sensor.offline"] = { entity_id: "sensor.offline", state: "unavailable" };
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const leaked = [...card.shadowRoot.querySelectorAll("multi-entity-tile-visibility")]
      .flatMap((observer, index) => observer.visible ? [conditions[index]] : []);
    card.remove();
    return leaked;
  });
  assert.deepEqual(result, []);
});

test("numeric visibility distinguishes quoted decimals from entity thresholds", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    const control = (above: string | number, below: string | number) => ({
      type: "toggle", entity: "switch.desk",
      visibility: [{ condition: "numeric_state", entity_id: "sensor.progress", above, below }],
    });
    card.setConfig({
      entity: "light.desk",
      controls: [control("0.5", "2.5"), control(0.5, 2.5), control("input_number.min", "input_number.max")],
    });
    const hass = window.makeHass();
    const state = (entity_id: string, value: string) => ({ entity_id, state: value });
    hass.states["sensor.progress"] = state("sensor.progress", "1");
    hass.states["input_number.min"] = state("input_number.min", "0.5");
    hass.states["input_number.max"] = state("input_number.max", "2.5");
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const observers = [...card.shadowRoot.querySelectorAll("multi-entity-tile-visibility")];
    const visible = () => observers.map((observer) => observer.visible);
    const initial = visible();
    card.hass = { ...hass, states: { ...hass.states, "0.5": state("0.5", "2"), "2.5": state("2.5", "0") } };
    const ignoredDecimals = observers.every((observer) => observer.hass === hass);
    const update = (id: string, value: string) => {
      card.hass = { ...hass, states: { ...hass.states, [id]: state(id, value) } };
      return visible();
    };
    const atLower = update("sensor.progress", "0.5");
    const atUpper = update("sensor.progress", "2.5");
    card.hass = hass;
    const raisedMin = update("input_number.min", "1");
    card.hass = hass;
    const loweredMax = update("input_number.max", "1");
    card.remove();
    return { initial, ignoredDecimals, atLower, atUpper, raisedMin, loweredMax };
  });
  assert.deepEqual(result, {
    initial: [true, true, true], ignoredDecimals: true,
    atLower: [false, false, false], atUpper: [false, false, false],
    raisedMin: [true, true, false], loweredMax: [true, true, false],
  });
});

test("native Lovelace comparisons track referenced states without changing the current entity", async () => {
  const result = await page.evaluate(async () => {
    window.installNativeVisibility(([root], hass, context) => {
      const rule = window.requireFixture([root.conditions ?? root].flat()[0], "comparison rule");
      const id = String(rule.entity ?? context);
      const values = [rule.state ?? rule.state_not].flat();
      const matches = values.some((value) => value && hass.states[value]?.state === hass.states[id]?.state);
      return rule.state === undefined ? !matches : matches;
    });
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const rules = [
      { condition: "state", entity: "lock.desk", state: "sensor.compare" },
      { condition: "and", conditions: { condition: "state", state_not: ["jammed", "sensor.compare"] } },
      { entity: "lock.desk", state: ["sensor.compare"] },
      { state_not: "sensor.compare" },
      { condition: "state", entity_id: "lock.desk", state: "sensor.compare" },
      { condition: "state", entity: "lock.desk", state: "0.5" },
    ];
    card.setConfig({ entity: "light.desk", controls: rules.map((rule) => ({
      type: "more-info", entity: "lock.desk", visibility: [rule],
    })) });
    const hass = window.makeHass();
    hass.states["sensor.compare"] = { entity_id: "sensor.compare", state: "locked" };
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const observers = [...card.shadowRoot.querySelectorAll("multi-entity-tile-visibility")];
    const visible = () => observers.slice(0, 4).map((observer) => observer.visible);
    const initial = visible();
    const next = { ...hass, states: { ...hass.states,
      "sensor.compare": { entity_id: "sensor.compare", state: "unlocked" },
      "0.5": { entity_id: "0.5", state: "locked" },
    } };
    card.hass = next;
    const changed = visible();
    const forwarded = observers.map((observer) => observer.hass === next);
    card.hass = { ...next, states: { ...next.states, "lock.desk": { entity_id: "lock.desk", state: "unlocked" } } };
    const restored = visible();
    card.remove();
    return { initial, changed, forwarded, restored };
  });
  assert.deepEqual(result, {
    initial: [true, false, true, false], changed: [false, true, false, true],
    forwarded: [true, true, true, true, false, false], restored: [true, false, true, false],
  });
});

test("fallback treats entity-shaped state comparisons as literals", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    card.setConfig({ entity: "light.desk", controls: [{
      type: "toggle", entity: "lock.desk", visibility: [{ condition: "state", state: "sensor.compare" }],
    }] });
    const hass = window.makeHass();
    card.hass = hass;
    const observer = card.shadowRoot.querySelector("multi-entity-tile-visibility")!;
    const states = { ...hass.states, "sensor.compare": { entity_id: "sensor.compare", state: "locked" } };
    card.hass = { ...hass, states };
    const ignored = observer.hass === hass && !observer.visible;
    card.hass = { ...hass, states: { ...states, "lock.desk": { entity_id: "lock.desk", state: "sensor.compare" } } };
    return { ignored, literal: observer.visible };
  });
  assert.deepEqual(result, { ignored: true, literal: true });
});

test("native location targets react to zone removal, restoration and active zone changes", async () => {
  const result = await page.evaluate(async () => {
    window.installNativeVisibility(([root], hass) => {
      const rule = window.requireFixture([root.conditions ?? root].flat()[0], "location rule");
      if (!rule.target) return false;
      // All selectors in this fixture resolve to zone.office. Another zone can become active first.
      return !!hass.states["zone.office"] && (rule.match_mode !== "active_zone" ||
        hass.states["zone.other"]?.attributes?.passive === true);
    });
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const direct = { condition: "location", target: { entity_id: "zone.office" } };
    const conditions = [
      direct, { condition: "and", conditions: [{ ...direct, target: { entity_id: ["zone.office"] } }] },
      ...["area_id", "label_id", "floor_id", "device_id"].map((key) => ({
        condition: "location", target: { [key]: "work" },
      })),
      { ...direct, match_mode: "active_zone" },
      { condition: "location", away: true },
    ];
    card.setConfig({ entity: "light.desk", controls: conditions.map((rule) => ({
      type: "toggle", entity: "switch.desk", visibility: [rule],
    })) });
    const hass = window.makeHass();
    hass.states["person.test"] = { entity_id: "person.test", state: "Office",
      attributes: { in_zones: ["zone.other", "zone.office"] } };
    hass.states["zone.office"] = { entity_id: "zone.office", state: "1" };
    hass.states["zone.other"] = { entity_id: "zone.other", state: "1", attributes: { passive: true } };
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const observers = [...card.shadowRoot.querySelectorAll("multi-entity-tile-visibility")];
    const count = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!._config.features!.length;
    const initial = count();
    const missing = { ...hass.states };
    delete missing["zone.office"];
    let scans = 0;
    const states = new Proxy(missing, {
      ownKeys(target) { scans++; return Reflect.ownKeys(target); },
    });
    card.hass = { ...hass, states };
    const removed = count();
    card.hass = hass;
    const restored = count();
    const next = { ...hass, states: { ...hass.states,
      "zone.other": { entity_id: "zone.other", state: "1", attributes: { passive: false } },
    } };
    card.hass = next;
    const active = count();
    const forwarded = observers.map((observer) => observer.hass === next);
    const other = { ...next, states: { ...next.states, "sensor.other": { entity_id: "sensor.other", state: "1" } } };
    card.hass = other;
    const ignored = observers.every((observer) => observer.hass !== other);
    card.remove();
    return { initial, removed, restored, active, forwarded, ignored, scans };
  });
  assert.deepEqual(result, {
    initial: 7, removed: 0, restored: 7, active: 6, scans: 1,
    forwarded: [false, false, true, true, true, true, true, false], ignored: true,
  });
});

test("native location observers track person additions, changes, replacements and removals", async () => {
  const result = await page.evaluate(async () => {
    window.installNativeVisibility(([condition], hass) => condition.condition === "location" &&
      Object.values(hass.states).some((state) => state.entity_id.startsWith("person.") && state.state === "home"));
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    const hass = window.makeHass();
    card.hass = hass;
    card.setConfig({
      entity: "light.desk",
      controls: [{ type: "toggle", entity: "switch.desk", visibility: [{ condition: "location" }] }],
    });
    await customElements.whenDefined("multi-entity-tile-renderer");
    const observer = card.shadowRoot.querySelector("multi-entity-tile-visibility")!;
    const renderer = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const features = () => renderer()._config.features!.length;
    const initial = features();
    const update = (entity_id: string, state: string) => {
      card.hass = { ...hass, states: { ...hass.states, [entity_id]: { entity_id, state } } };
      return features();
    };
    const added = update("person.alex", "home");
    const changed = update("person.alex", "away");
    const replaced = update("person.sam", "home");
    const previous = observer.hass!;
    const tile = renderer();
    const writes = tile.hassWrites;
    card.hass = { ...previous, states: { ...previous.states, "sensor.other": { entity_id: "sensor.other", state: "1" } } };
    const ignored = observer.hass === previous && renderer() === tile && tile.hassWrites === writes;
    card.hass = hass;
    const removed = features();
    const retained = observer === card.shadowRoot.querySelector("multi-entity-tile-visibility");
    card.remove();
    return { initial, added, changed, replaced, ignored, removed, retained };
  });
  assert.deepEqual(result, { initial: 0, added: 1, changed: 0, replaced: 1, ignored: true, removed: 0, retained: true });
});

test("native visibility shares listeners by context and reconnects after detachment", async () => {
  const result = await page.evaluate(async () => {
    let enabled = true;
    const native = window.installNativeVisibility(([condition], hass, entity) =>
      enabled && !!entity && window.requireFixture(hass.states[entity], entity).state === condition.state);
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const control = (entity: string) => ({ type: "toggle", entity, visibility: [{ condition: "state", state: "on" }] });
    card.setConfig({ entity: "sensor.progress", controls: [control("switch.desk"), control("switch.desk"), control("light.desk")] });
    const hass = window.makeHass();
    window.requireFixture(hass.states["switch.desk"], "switch.desk").state = "on";
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const snapshot = () => ({
      listeners: native.listenerCount,
      features: card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!._config.features!.length,
    });
    const initial = snapshot();
    enabled = false;
    native.notify();
    await Promise.resolve();
    const notified = snapshot();
    card.preview = true;
    const preview = snapshot();
    card.preview = false;
    card.remove();
    enabled = true;
    native.notify();
    await Promise.resolve();
    const detached = snapshot();
    document.body.append(card);
    await Promise.resolve();
    const reconnected = snapshot();
    card.setConfig({ entity: "sensor.progress" });
    const reset = snapshot();
    card.remove();
    return { initial, notified, preview, detached, reconnected, reset };
  });
  assert.deepEqual(result, {
    initial: { listeners: 2, features: 2 }, notified: { listeners: 2, features: 0 },
    preview: { listeners: 2, features: 3 }, detached: { listeners: 0, features: 0 },
    reconnected: { listeners: 2, features: 2 }, reset: { listeners: 0, features: 0 },
  });
});

test("the state editor loads visibility on demand and keeps conditions through drafts and reordering", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass();
    const initial = [{ condition: "state", state: "off" }];
    const first = { entity: "switch.desk", label: "Power", visibility: initial };
    editor.setConfig({ entity: "light.desk", states: [first, { entity: "lock.desk" }] });
    const saved: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      saved.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;
    root.querySelector<FixtureElement>(".state-entries .edit-icon")!.click();
    const detail = root.querySelector<FixtureElement>(".state-detail")!;
    const form = detail.querySelector("ha-form")!;
    const caption = () => detail.querySelector(".visibility-summary")!.textContent;
    const lazy = !detail.querySelector("hui-card-visibility-editor") && !detail.querySelector("hui-card-features-editor");
    const english = caption();
    detail.querySelector<FixtureElement>(".visibility")!.shadowRoot.querySelector("button")!.click();
    await Promise.resolve();
    const picker = window.requireFixture(detail.querySelector("hui-card-visibility-editor"), "state visibility editor");
    const loaded = { entity: picker.entityId, visibility: picker.config.visibility };
    const changeEntity = (entity: string) =>
      form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { entity, label: "Power" } } }));
    const changeVisibility = (visibility: unknown) =>
      picker.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { visibility } } }));
    changeEntity("");
    changeVisibility([...initial, { condition: "user", users: ["user-1"] }]);
    const held = !saved.length && !detail.querySelector<HTMLElement>(".hint")!.hidden;
    const portuguese = window.makeHass({ language: "pt-BR" });
    editor.hass = portuguese;
    const localized = [caption(), root.querySelector(".state-entries .secondary")!.textContent, picker.hass === portuguese];
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelector(".state-entries .handle")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    const previous = saved.at(-1)?.states?.[1];
    root.querySelectorAll<FixtureElement>(".state-entries .edit-icon")[1]!.click();
    changeEntity("light.desk");
    const valid = saved.at(-1)?.states?.[1];
    const synced = picker.entityId;
    changeVisibility([null]);
    const rejected = saved.length === 2 && !detail.querySelector<HTMLElement>(".hint")!.hidden;
    changeVisibility([]);
    const cleared = saved.at(-1)?.states?.[1];
    const summary = caption();
    editor.remove();
    return { lazy, english, loaded, held, localized, previous, valid, synced, rejected, cleared, summary };
  });
  const visibility = [{ condition: "state", state: "off" }];
  const loaded = { entity: "switch.desk", visibility };
  assert.deepEqual(result, {
    lazy: true, english: "Visibility (1 condition)", loaded, held: true,
    localized: ["Visibilidade (2 condições)", "Power · Condicional", true],
    previous: { ...loaded, label: "Power" }, synced: "light.desk",
    valid: { entity: "light.desk", label: "Power", visibility: [...visibility, { condition: "user", users: ["user-1"] }] },
    rejected: true, cleared: { entity: "light.desk", label: "Power" }, summary: "Visibilidade",
  });
});

test("editor lazily mounts visibility editor, preserves conditions and removes empty lists", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass();
    editor.setConfig({
      entity: "lock.desk",
      controls: [{ type: "native", entity: "button.start", features: [{ type: "button" }] }],
    });
    const configs: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => configs.push(detail.config));
    const root = editor.shadowRoot!;
    root.querySelector<FixtureElement>('[data-action="edit"]')!.click();
    const entry = root.querySelector<FixtureElement>(".control-detail")!;
    const beforeOpen = Boolean(entry.querySelector<FixtureElement>("hui-card-visibility-editor")!);
    const visPanel = entry.querySelector<FixtureElement>(".visibility")!;
    visPanel.shadowRoot!.querySelector<FixtureElement>("button")!.click();
    await Promise.resolve();
    const visEd = entry.querySelector<FixtureElement>("hui-card-visibility-editor")!;
    const initialEntityId = visEd?.entityId;
    const cond = [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }];
    visEd.dispatchEvent(new CustomEvent("value-changed", {
      bubbles: true,
      detail: { value: { visibility: cond } },
    }));
    const added = configs.at(-1)?.controls?.[0];
    const summaryWithCond = entry.querySelector<FixtureElement>(".visibility-summary")!.textContent;
    const captionWithCond = root.querySelector<FixtureElement>(".entries .secondary")!.textContent;

    visEd.dispatchEvent(new CustomEvent("value-changed", {
      bubbles: true,
      detail: { value: {} },
    }));
    const cleared = configs.at(-1)?.controls?.[0];
    const summaryCleared = entry.querySelector<FixtureElement>(".visibility-summary")!.textContent;
    editor.remove();
    return {
      beforeOpen,
      mounted: Boolean(visEd),
      initialEntityId,
      addedVisibility: added?.visibility,
      summaryWithCond,
      captionWithCond,
      clearedHasVisibility: Object.hasOwn(cleared ?? {}, "visibility"),
      summaryCleared,
    };
  });
  assert.equal(result.beforeOpen, false);
  assert.equal(result.mounted, true);
  assert.equal(result.initialEntityId, "button.start");
  assert.deepEqual(result.addedVisibility, [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }]);
  assert.equal(result.summaryWithCond, "Visibility (1 condition)");
  assert.match(result.captionWithCond, /Conditional/);
  assert.equal(result.clearedHasVisibility, false);
  assert.equal(result.summaryCleared, "Visibility");
});

test("editor and validation default to English and localize dynamically for pt-BR", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "lock.desk",
      controls: [{
        type: "native", entity: "button.start", features: [{ type: "button" }],
        visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
      }],
    });
    const root = editor.shadowRoot!;
    root.querySelector<FixtureElement>('[data-action="edit"]')!.click();
    const enHeading = root.querySelector<FixtureElement>(".controls-heading")!.textContent;
    const enAdd = root.querySelector<FixtureElement>(".add-control-label")!.textContent;
    const enVis = root.querySelector<FixtureElement>(".visibility-summary")!.textContent;
    const enRemove = root.querySelector<FixtureElement>('[data-action="remove"]')!.label;
    const form = root.querySelector<FixtureElement>(".content")!;
    const enEntityLabel = form.computeLabel({ name: "entity" });
    const enContent = window.requireFixture(form.schema[1], "English content section").title;

    editor.hass = window.makeHass({ language: "pt-BR" });
    const ptHeading = root.querySelector<FixtureElement>(".controls-heading")!.textContent;
    const ptAdd = root.querySelector<FixtureElement>(".add-control-label")!.textContent;
    const ptVis = root.querySelector<FixtureElement>(".visibility-summary")!.textContent;
    const ptRemove = root.querySelector<FixtureElement>('[data-action="remove"]')!.label;
    const positions = window.requireFixture(root.querySelector<FixtureElement>(".features-form")?.schema[0], "position field");
    const ptPositions = positions.selector.select.options.map(({ label }) => label);
    const ptEntityLabel = form.computeLabel({ name: "entity" });
    const ptContent = window.requireFixture(form.schema[1], "Portuguese content section").title;

    const card = document.createElement("multi-entity-tile") as FixtureElement;
    card.hass = window.makeHass({ language: "pt-BR" });
    let ptError = "";
    try {
      card.setConfig({ entity: "invalid" });
    } catch (error) {
      ptError = (error instanceof Error ? error.message : String(error));
    }

    return {
      enHeading, enAdd, enVis, enRemove, enEntityLabel, enContent,
      ptHeading, ptAdd, ptVis, ptRemove, ptEntityLabel, ptContent, ptPositions, ptError,
      cardMeta: window.customCards!.find((entry) => entry.type === "multi-entity-tile"),
    };
  });
  assert.equal(result.enHeading, "Controls");
  assert.equal(result.enAdd, "Add control");
  assert.equal(result.enVis, "Visibility (1 condition)");
  assert.equal(result.enRemove, "Remove");
  assert.equal(result.enEntityLabel, "Primary entity");
  assert.equal(result.enContent, "Content");

  assert.equal(result.ptHeading, "Controles");
  assert.equal(result.ptAdd, "Adicionar controle");
  assert.equal(result.ptVis, "Visibilidade (1 condição)");
  assert.equal(result.ptRemove, "Remover");
  assert.equal(result.ptEntityLabel, "Entidade principal");
  assert.equal(result.ptContent, "Conteúdo");
  assert.deepEqual(result.ptPositions, ["Inferior", "Em linha"]);
  assert.match(result.ptError, /entidade válida/);
  assert.equal(result.cardMeta?.name, "Multi-Entity Tile");
});

test("sun and zone visibility conditions forward relevant hass updates while ignoring unrelated entities", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    card.setConfig({
      entity: "sensor.progress",
      controls: [
        {
          type: "native", entity: "button.start", features: [{ type: "button" }],
          visibility: [{ condition: "sun", after: "sunset" }],
        },
        {
          type: "native", entity: "switch.desk", features: [{ type: "toggle" }],
          visibility: [{ condition: "zone", entity_id: "person.alex", zone: "zone.home" }],
        },
      ],
    });
    const hass = window.makeHass();
    hass.states["sun.sun"] = { entity_id: "sun.sun", state: "above_horizon" };
    hass.states["person.alex"] = { entity_id: "person.alex", state: "home" };
    hass.states["zone.home"] = { entity_id: "zone.home", state: "1" };
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");

    const observers = [...card.shadowRoot!.querySelectorAll<FixtureElement>("multi-entity-tile-visibility")];
    const counters = observers.map((observer) => {
      let writes = 0;
      const proto = Object.getPrototypeOf(observer);
      const { get, set } = window.requireFixture(Object.getOwnPropertyDescriptor(proto, "hass"), "hass descriptor");
      if (!get || !set) throw new Error("Expected hass accessors");
      Object.defineProperty(observer, "hass", {
        get,
        set(value) { writes++; set.call(this, value); },
      });
      return () => writes;
    });
    const counts = () => counters.map((read) => read());

    card.hass = { ...hass, states: { ...hass.states, "sensor.unrelated": { entity_id: "sensor.unrelated", state: "1" } } };
    const afterUnrelated = counts();

    const hassAfterSun = {
      ...hass,
      states: { ...hass.states, "sun.sun": { entity_id: "sun.sun", state: "below_horizon" } },
    };
    card.hass = hassAfterSun;
    const afterSun = counts();

    card.hass = {
      ...hassAfterSun,
      states: { ...hassAfterSun.states, "zone.home": { entity_id: "zone.home", state: "2" } },
    };
    const afterZone = counts();

    card.remove();
    return { observerCount: observers.length, afterUnrelated, afterSun, afterZone };
  });
  assert.equal(result.observerCount, 2);
  assert.deepEqual(result.afterUnrelated, [0, 0]);
  assert.deepEqual(result.afterSun, [1, 0]);
  assert.deepEqual(result.afterZone, [1, 1]);
});

test("editor exposes Interactions panel and card preserves more_info_entity on explicit more-info actions", async () => {
  const result = await page.evaluate(async () => {
    const Card = (customElements.get("multi-entity-tile") as FixtureConstructor);
    const editor = await Card.getConfigElement();
    const hass = window.makeHass();
    editor.hass = hass;
    editor.setConfig({
      entity: "sensor.progress",
      icon_entity: "light.desk",
      more_info_entity: "lock.desk",
    });
    const root = editor.shadowRoot!;
    const sectionOrder = [...root.querySelectorAll<FixtureElement>(".main-view > .content, .main-view > .states-panel, .main-view > .interactions, .main-view > .controls-panel")]
      .map((node) => node.className);
    const interactionsForm = root.querySelector<FixtureElement>(".interactions")!;
    const interactions = window.requireFixture(interactionsForm.schema[0], "interactions section");
    const tapField = interactions.schema.find(({ name }) => name === "tap_action");
    const iconTapField = interactions.schema.find(({ name }) => name === "icon_tap_action");
    const optionalActions = interactions.schema.find(({ type }) => type === "optional_actions");

    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => published.push(detail.config));
    interactionsForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: {
        value: {
          ...interactionsForm.data,
          tap_action: { action: "more-info" },
          hold_action: { action: "more-info" },
          icon_tap_action: { action: "none" },
        },
      },
    }));

    const card = document.createElement("multi-entity-tile") as FixtureElement;
    card.setConfig(published.at(-1));
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const nativeConfig = card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!._config;

    editor.setConfig({ entity: "sensor.progress", icon_entity: "sensor.progress" });
    const sensorIconTap = window.requireFixture(
      interactionsForm.schema[0]?.schema.find(({ name }) => name === "icon_tap_action"), "sensor icon action",
    ).selector.ui_action.default_action;

    return {
      sectionOrder,
      interactionsIcon: interactions.icon,
      tapDefault: tapField!.selector.ui_action.default_action,
      tapContext: tapField!.context,
      lightIconDefault: iconTapField!.selector.ui_action.default_action,
      sensorIconDefault: sensorIconTap,
      optionalActionNames: optionalActions!.schema.map(({ name }) => name),
      nativeTap: nativeConfig.tap_action,
      nativeHold: nativeConfig.hold_action,
      nativeIconTap: nativeConfig.icon_tap_action,
    };
  });
  assert.deepEqual(result.sectionOrder, ["content", "states-panel", "interactions", "controls-panel"]);
  assert.equal(result.interactionsIcon, "mdi:gesture-tap");
  assert.equal(result.tapDefault, "more-info");
  assert.deepEqual(result.tapContext, { entity: "more_info_entity" });
  assert.equal(result.lightIconDefault, "toggle");
  assert.equal(result.sensorIconDefault, "none");
  assert.deepEqual(result.optionalActionNames, [
    "hold_action", "icon_hold_action", "double_tap_action", "icon_double_tap_action",
  ]);
  assert.deepEqual(result.nativeTap, { action: "more-info", entity: "lock.desk" });
  assert.deepEqual(result.nativeHold, { action: "more-info", entity: "lock.desk" });
  assert.deepEqual(result.nativeIconTap, { action: "none" });
});

test("editor isolates interaction changes from an invalid Content draft and recovery", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    editor.hass = window.makeHass();
    editor.setConfig({
      entity: "sensor.progress",
      more_info_entity: "lock.desk",
      tap_action: { action: "more-info" },
      hold_action: { action: "toggle" },
    });
    const interactionKeys = [
      "more_info_entity", "tap_action", "hold_action", "double_tap_action",
      "icon_tap_action", "icon_hold_action", "icon_double_tap_action",
    ];
    const root = editor.shadowRoot!;
    const contentForm = root.querySelector<FixtureElement>(".content")!;
    const interactionsForm = root.querySelector<FixtureElement>(".interactions")!;
    const hint = root.querySelector<FixtureElement>(".config-hint")!;
    const initialExcludesInteractions = interactionKeys.every((key) => !Object.hasOwn(contentForm.data, key));

    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => published.push(detail.config));

    const invalidDraft = { ...contentForm.data, entity: "invalid" };
    contentForm.data = invalidDraft;
    contentForm.dispatchEvent(new CustomEvent("value-changed", { detail: { value: invalidDraft } }));
    const publishedOnInvalid = published.length;

    interactionsForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: {
        value: {
          ...interactionsForm.data,
          more_info_entity: "",
          tap_action: { action: "none" },
          icon_tap_action: { action: "none" },
          hold_action: undefined,
        },
      },
    }));
    const draftSurvived = contentForm.data === invalidDraft && !hint.hidden;
    const afterInteractionEdit = published.at(-1);

    contentForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: {
        value: {
          ...invalidDraft,
          entity: "sensor.progress",
          name: "Recovered",
          hold_action: { action: "toggle" },
          more_info_entity: "lock.desk",
        },
      },
    }));
    const afterRecovery = published.at(-1);
    const recoveredExcludesInteractions = interactionKeys.every((key) => !Object.hasOwn(contentForm.data, key));

    return {
      initialExcludesInteractions,
      publishedOnInvalid,
      draftSurvived,
      afterInteractionEdit,
      hintHiddenAfterRecovery: hint.hidden,
      afterRecovery,
      recoveredExcludesInteractions,
    };
  });
  assert.equal(result.initialExcludesInteractions, true);
  assert.equal(result.publishedOnInvalid, 0);
  assert.equal(result.draftSurvived, true);
  assert.deepEqual(result.afterInteractionEdit, {
    entity: "sensor.progress",
    tap_action: { action: "none" },
    icon_tap_action: { action: "none" },
  });
  assert.equal(result.hintHiddenAfterRecovery, true);
  assert.deepEqual(result.afterRecovery, {
    entity: "sensor.progress",
    name: "Recovered",
    tap_action: { action: "none" },
    icon_tap_action: { action: "none" },
  });
  assert.equal(result.recoveredExcludesInteractions, true);
});

test("editor manages Displayed states with entity-scoped attributes, reordering and time_format", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass();
    editor.setConfig({
      entity: "sensor.progress",
      states: [
        { entity: "sensor.progress", label: "Job" },
        { entity: "light.desk", attribute: "brightness" },
      ],
    });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot!;
    const statesPanel = root.querySelector<FixtureElement>(".states-panel")!;
    const contentForm = root.querySelector<FixtureElement>(".content")!;
    const timeFormatField = contentForm.schema.find(({ name }) => name === "content")!
      .schema.find(({ name }) => name === "time_format");

    const initialTitles = [...root.querySelectorAll<FixtureElement>(".state-entries .feature-title")].map(({ textContent }) => textContent);
    const initialSubtitles = [...root.querySelectorAll<FixtureElement>(".state-entries .secondary")].map(({ textContent }) => textContent);

    root.querySelector<FixtureElement>('.state-entries [data-action="edit"]')!.click();
    const detailForm = root.querySelector<FixtureElement>(".state-detail ha-form")!;
    const attrSchema = detailForm.schema.find(({ name }) => name === "attribute");
    const attrHelper = detailForm.computeHelper({ name: "attribute" });

    detailForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { entity: "", label: "Job" } },
    }));
    const invalidHint = root.querySelector<FixtureElement>(".state-detail .hint")!.textContent;
    const publishesAfterInvalid = published.length;

    detailForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { entity: "sensor.progress", attribute: "last_changed", label: "Updated" } },
    }));
    root.querySelector<FixtureElement>(".back-button")!.click();
    const returnedToStates = statesPanel.expanded && !root.querySelector<FixtureElement>(".main-view")!.hidden;

    root.querySelector<FixtureElement>(".state-entries .handle")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    const keyboardOrder = published.at(-1)!.states!.map(({ entity }) => entity);

    root.querySelector<FixtureElement>(".states-sortable")!.dispatchEvent(new CustomEvent("item-moved", {
      detail: { oldIndex: 1, newIndex: 0 },
    }));
    await Promise.resolve();
    const dragOrder = published.at(-1)!.states!.map(({ entity }) => entity);

    root.querySelector<FixtureElement>(".add-state")!.click();
    const addedStates = published.at(-1)!.states!.length;
    root.querySelector<FixtureElement>(".back-button")!.click();

    contentForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...contentForm.data, hide_state: true, time_format: "24" } },
    }));
    const hiddenWhenHideState = statesPanel.hidden;
    const statesPreserved = published.at(-1)!.states!.length;
    const savedTimeFormat = published.at(-1)!.time_format;

    contentForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...contentForm.data, hide_state: false } },
    }));
    while (root.querySelector<FixtureElement>('.state-entries [data-action="remove"]')!) {
      root.querySelector<FixtureElement>('.state-entries [data-action="remove"]')!.click();
    }
    const afterRemoveAll = published.at(-1)!.states;
    editor.remove();

    return {
      timeFormatSelector: timeFormatField!.selector,
      initialTitles, initialSubtitles,
      attrSelector: attrSchema!.selector,
      attrContext: attrSchema!.context,
      attrHelper,
      invalidHint, publishesAfterInvalid,
      returnedToStates, keyboardOrder, dragOrder,
      addedStates, hiddenWhenHideState, statesPreserved, savedTimeFormat, afterRemoveAll,
    };
  });
  assert.deepEqual(result.timeFormatSelector, { ui_time_format: {} });
  assert.deepEqual(result.initialTitles, ["sensor.progress", "light.desk"]);
  assert.deepEqual(result.initialSubtitles, ["Job", "brightness"]);
  assert.deepEqual(result.attrSelector, { attribute: {} });
  assert.deepEqual(result.attrContext, { filter_entity: "entity" });
  assert.match(result.attrHelper!, /last_changed/);
  assert.match(result.invalidHint, /entity/);
  assert.equal(result.publishesAfterInvalid, 0);
  assert.equal(result.returnedToStates, true);
  assert.deepEqual(result.keyboardOrder, ["light.desk", "sensor.progress"]);
  assert.deepEqual(result.dragOrder, ["sensor.progress", "light.desk"]);
  assert.equal(result.addedStates, 3);
  assert.equal(result.hiddenWhenHideState, true);
  assert.equal(result.statesPreserved, 3);
  assert.equal(result.savedTimeFormat, "24");
  assert.deepEqual(result.afterRemoveAll, []);
});

test("editor delegates standard labels and helpers to hass.localize with fallback", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    const deStrings: Record<string, string> = {
      "ui.panel.lovelace.editor.card.generic.content": "Inhalt",
      "ui.panel.lovelace.editor.card.generic.interactions": "Interaktionen",
      "ui.panel.lovelace.editor.card.generic.icon": "Symbol",
      "ui.panel.lovelace.editor.card.tile.color": "Farbe",
      "ui.panel.lovelace.editor.card.tile.tap_action": "Beim Antippen der Karte",
      "ui.panel.lovelace.editor.card.tile.tap_action_description": "Aktion beim Antippen.",
      "ui.panel.lovelace.editor.card.tile.content_layout_options.horizontal": "Waagerecht",
      "ui.panel.lovelace.editor.edit_card.tab_visibility": "Sichtbarkeit",
      "ui.common.back": "Zurück",
      "ui.common.remove": "Entfernen",
    };
    const hass = window.makeHass({ language: "de" });
    hass.localize = (key) => deStrings[key] ?? "";
    editor.hass = hass;
    editor.setConfig({
      entity: "lock.desk",
      controls: [{
        type: "native", entity: "button.start", features: [{ type: "button" }],
        visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
      }],
    });
    const root = editor.shadowRoot!;
    const form = root.querySelector<FixtureElement>(".content")!;
    const interactionsForm = root.querySelector<FixtureElement>(".interactions")!;
    root.querySelector<FixtureElement>('.entries [data-action="edit"]')!.click();
    const content = window.requireFixture(form.schema[1], "content section");
    const layout = window.requireFixture(content.schema.find(({ name }) => name === "content_layout"), "content layout");
    return {
      contentTitle: content.title,
      interactionsTitle: window.requireFixture(interactionsForm.schema[0], "interactions section").title,
      horizontalLabel: window.requireFixture(layout.selector.select.options[0], "horizontal layout").label,
      iconLabel: form.computeLabel({ name: "icon" }),
      colorLabel: form.computeLabel({ name: "color" }),
      tapLabel: interactionsForm.computeLabel({ name: "tap_action" }),
      tapHelper: interactionsForm.computeHelper({ name: "tap_action" }),
      primaryEntityFallback: form.computeLabel({ name: "entity" }),
      backLabel: root.querySelector<FixtureElement>(".back-button")!.label,
      removeLabel: root.querySelector<FixtureElement>('.entries [data-action="remove"]')!.label,
      visibilitySummary: root.querySelector<FixtureElement>(".visibility-summary")!.textContent,
    };
  });
  assert.deepEqual(result, {
    contentTitle: "Inhalt",
    interactionsTitle: "Interaktionen",
    horizontalLabel: "Waagerecht",
    iconLabel: "Symbol",
    colorLabel: "Farbe",
    tapLabel: "Beim Antippen der Karte",
    tapHelper: "Aktion beim Antippen.",
    primaryEntityFallback: "Primary entity",
    backLabel: "Zurück",
    removeLabel: "Entfernen",
    visibilitySummary: "Sichtbarkeit (1)",
  });
});

test("hide_unknown and hide_unavailable filter states independently without flashing or remounting controls", async () => {
  const result = await page.evaluate(async () => {
    let createdDisplays = 0;
    const origCreate = document.createElement.bind(document);
    document.createElement = ((tag: string, options?: ElementCreationOptions) => {
      if (tag === "state-display") createdDisplays++;
      return origCreate(tag, options);
    }) as typeof document.createElement;

    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    // Single primary-entity state with hide_unavailable stays dynamic and never flashes on initial hass.
    card.setConfig({
      entity: "light.desk",
      states: [{ entity: "light.desk", hide_unavailable: true }],
      controls: [{ type: "toggle", entity: "switch.desk" }],
    });
    await customElements.whenDefined("multi-entity-tile-renderer");
    const initialTile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const initialControl = initialTile.renderRoot.querySelector("multi-entity-tile-feature");
    let hass = window.makeHass();
    hass.states["light.desk"] = { entity_id: "light.desk", state: "unavailable" };
    createdDisplays = 0;
    card.hass = hass;
    const flashedOnInitial = createdDisplays > 0;
    const initialEmpty = !initialTile.renderRoot.querySelector('[slot="secondary"]');
    hass = { ...hass, states: { ...hass.states, "light.desk": { entity_id: "light.desk", state: "on" } } };
    card.hass = hass;
    const recoveredSingle = [
      initialTile === card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer"),
      initialControl === initialTile.renderRoot.querySelector("multi-entity-tile-feature"),
      Array.from(initialTile.renderRoot.querySelectorAll("state-display"), (d) => d.stateObj?.state),
    ];

    // Multi-state card: default (neither flag), independent flags, and both enabled.
    card.setConfig({
      entity: "light.desk",
      states: [
        { entity: "sensor.a", label: "A" },
        { entity: "sensor.b", label: "B", hide_unknown: true },
        { entity: "sensor.c", label: "C", hide_unavailable: true },
        { entity: "sensor.d", label: "D", hide_unknown: true, hide_unavailable: true },
      ],
      controls: [{ type: "toggle", entity: "switch.desk" }],
    });
    const tile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const control = tile.renderRoot.querySelector("multi-entity-tile-feature");
    const setStates = (values: Record<string, string>) => {
      const states = { ...hass.states };
      for (const [id, state] of Object.entries(values)) states[id] = { entity_id: id, state };
      hass = { ...hass, states };
      card.hass = hass;
    };
    const read = () => ({
      entities: Array.from(tile.renderRoot.querySelectorAll("state-display"), (d) => [d.stateObj?.entity_id, d.stateObj?.state]),
      text: tile.renderRoot.querySelector('[slot="secondary"]')?.textContent ?? null,
    });

    setStates({ "sensor.a": "unknown", "sensor.b": "unknown", "sensor.c": "unknown", "sensor.d": "unknown" });
    const allUnknown = read();

    setStates({ "sensor.a": "unavailable", "sensor.b": "unavailable", "sensor.c": "unavailable", "sensor.d": "unavailable" });
    const allUnavailable = read();
    const multiPreserved = tile === card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer") &&
      control !== null && control === tile.renderRoot.querySelector("multi-entity-tile-feature");

    // Hide every state on a card where all states have both flags, then recover without remounting controls.
    card.setConfig({
      entity: "light.desk",
      states: [
        { entity: "sensor.b", label: "B", hide_unknown: true, hide_unavailable: true },
        { entity: "sensor.c", label: "C", hide_unknown: true, hide_unavailable: true },
      ],
      controls: [{ type: "toggle", entity: "switch.desk" }],
    });
    const allCardTile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const allCardControl = allCardTile.renderRoot.querySelector("multi-entity-tile-feature");
    const readAll = () => ({
      entities: Array.from(allCardTile.renderRoot.querySelectorAll("state-display"), (d) => [d.stateObj?.entity_id, d.stateObj?.state]),
      text: allCardTile.renderRoot.querySelector('[slot="secondary"]')?.textContent ?? null,
    });
    const allHidden = readAll();
    setStates({ "sensor.b": "10", "sensor.c": "unavailable" });
    const onlyFirst = readAll();
    setStates({ "sensor.b": "10", "sensor.c": "20" });
    const bothRecovered = readAll();
    const preserved = [
      multiPreserved,
      allCardTile === card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer"),
      allCardControl !== null && allCardControl === allCardTile.renderRoot.querySelector("multi-entity-tile-feature"),
    ];
    card.remove();
    return { flashedOnInitial, initialEmpty, recoveredSingle, allUnknown, allUnavailable, allHidden, onlyFirst, bothRecovered, preserved };
  });
  assert.deepEqual(result, {
    flashedOnInitial: false,
    initialEmpty: true,
    recoveredSingle: [true, true, ["on"]],
    allUnknown: {
      entities: [["sensor.a", "unknown"], ["sensor.c", "unknown"]],
      text: "A  · C ",
    },
    allUnavailable: {
      entities: [["sensor.a", "unavailable"], ["sensor.b", "unavailable"]],
      text: "A  · B ",
    },
    allHidden: { entities: [], text: null },
    onlyFirst: { entities: [["sensor.b", "10"]], text: "B " },
    bothRecovered: { entities: [["sensor.b", "10"], ["sensor.c", "20"]], text: "B  · C " },
    preserved: [true, true, true],
  });
});

test("state value filtering preserves valid attributes and timestamps while hiding unavailable fallbacks", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    card.setConfig({
      entity: "light.desk",
      states: [
        { entity: "sensor.zero", attribute: "level", hide_unavailable: true },
        { entity: "sensor.bool", attribute: "active", hide_unknown: true },
        { entity: "sensor.empty", attribute: "note", hide_unavailable: true },
        { entity: "sensor.ts", attribute: "last_changed", hide_unavailable: true },
        { entity: "sensor.ts_alias", attribute: "last-changed", hide_unavailable: true },
        { entity: "sensor.updated_alias", attribute: "last-updated", hide_unavailable: true },
        { entity: "sensor.literal", attribute: "mode", hide_unknown: true, hide_unavailable: true },
        { entity: "sensor.stripped", attribute: "watts", hide_unavailable: true },
        { entity: "sensor.normal_missing", attribute: "watts", hide_unavailable: true, hide_unknown: true },
      ],
    });
    const hass = window.makeHass();
    hass.states["sensor.zero"] = { entity_id: "sensor.zero", state: "unavailable", attributes: { level: 0 } };
    hass.states["sensor.bool"] = { entity_id: "sensor.bool", state: "unknown", attributes: { active: false } };
    hass.states["sensor.empty"] = { entity_id: "sensor.empty", state: "unavailable", attributes: { note: "" } };
    hass.states["sensor.ts"] = { entity_id: "sensor.ts", state: "unavailable", last_changed: "2026-12-24T10:00:00Z" };
    hass.states["sensor.ts_alias"] = { entity_id: "sensor.ts_alias", state: "unavailable", last_changed: "2026-12-24T10:01:00Z" };
    hass.states["sensor.updated_alias"] = { entity_id: "sensor.updated_alias", state: "unavailable", last_updated: "2026-12-24T10:02:00Z" };
    hass.states["sensor.literal"] = { entity_id: "sensor.literal", state: "on", attributes: { mode: "unknown" } };
    hass.states["sensor.stripped"] = { entity_id: "sensor.stripped", state: "unavailable", attributes: {} };
    hass.states["sensor.normal_missing"] = { entity_id: "sensor.normal_missing", state: "on", attributes: {} };
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const visible = () => Array.from(tile.renderRoot.querySelectorAll("state-display"), (d) => [d.stateObj?.entity_id, d.content]);
    const initial = visible();

    card.hass = {
      ...hass,
      states: {
        ...hass.states,
        "sensor.literal": { entity_id: "sensor.literal", state: "on", attributes: { mode: "eco" } },
        "sensor.stripped": { entity_id: "sensor.stripped", state: "on", attributes: { watts: 45 } },
      },
    };
    const recovered = visible();
    card.remove();
    return { initial, recovered };
  });
  assert.deepEqual(result, {
    initial: [
      ["sensor.zero", ["level"]],
      ["sensor.bool", ["active"]],
      ["sensor.empty", ["note"]],
      ["sensor.ts", ["last_changed"]],
      ["sensor.ts_alias", ["last-changed"]],
      ["sensor.updated_alias", ["last-updated"]],
      ["sensor.normal_missing", ["watts"]],
    ],
    recovered: [
      ["sensor.zero", ["level"]],
      ["sensor.bool", ["active"]],
      ["sensor.empty", ["note"]],
      ["sensor.ts", ["last_changed"]],
      ["sensor.ts_alias", ["last-changed"]],
      ["sensor.updated_alias", ["last-updated"]],
      ["sensor.literal", ["mode"]],
      ["sensor.stripped", ["watts"]],
      ["sensor.normal_missing", ["watts"]],
    ],
  });
});

test("combined visibility, hide_unavailable, preview and strict update filtering produce zero writes while hidden", async () => {
  const result = await page.evaluate(async () => {
    let evaluations = 0;
    window.installNativeVisibility(([condition], hass) => {
      evaluations++;
      return typeof condition.entity_id === "string" && hass.states[condition.entity_id]?.state === condition.state;
    });
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    card.setConfig({
      entity: "light.desk",
      states: [
        {
          entity: "sensor.gated",
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
          hide_unavailable: true,
        },
        {
          entity: "sensor.filtered",
          hide_unknown: true,
          hide_unavailable: true,
        },
      ],
      controls: [{ type: "toggle", entity: "switch.desk" }],
    });
    let hass = window.makeHass();
    hass.states["sensor.gated"] = { entity_id: "sensor.gated", state: "unavailable" };
    hass.states["sensor.filtered"] = { entity_id: "sensor.filtered", state: "unavailable" };
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const control = tile.renderRoot.querySelector("multi-entity-tile-feature");
    const update = (entity_id: string, state: string) => {
      hass = { ...hass, states: { ...hass.states, [entity_id]: { entity_id, state } } };
      card.hass = hass;
    };
    const visible = () => Array.from(tile.renderRoot.querySelectorAll("state-display"), (d) => [d.stateObj?.entity_id, d.stateObj?.state]);

    const initial = visible();

    // Unrelated updates: 0 tile writes and 0 visibility evaluations.
    let writes = tile.hassWrites;
    evaluations = 0;
    for (let i = 0; i < 500; i++) update("sensor.other", String(i));
    const unrelated = { writes: tile.hassWrites - writes, evaluations };

    // Updates to visibility-hidden state entity: 0 tile writes, 0 evaluations, stays hidden.
    writes = tile.hassWrites;
    evaluations = 0;
    for (let i = 0; i < 500; i++) update("sensor.gated", i % 2 ? "42" : "unavailable");
    const whileVisHidden = { writes: tile.hassWrites - writes, evaluations, visible: visible() };

    // Repeated updates keeping hide_unavailable state hidden: 0 tile writes.
    writes = tile.hassWrites;
    evaluations = 0;
    for (let i = 0; i < 500; i++) update("sensor.filtered", i % 2 ? "unknown" : "unavailable");
    const whileValueHidden = { writes: tile.hassWrites - writes, evaluations, visible: visible() };

    // Unlocking gate while sensor.gated is still "unavailable" keeps it hidden with 0 tile writes.
    update("sensor.gated", "unavailable");
    writes = tile.hassWrites;
    update("lock.desk", "unlocked");
    const unlockedStillUnavailable = { writes: tile.hassWrites - writes, visible: visible() };

    // Now sensor.gated recovers to "75" and sensor.filtered recovers to "99".
    update("sensor.gated", "75");
    update("sensor.filtered", "99");
    const recovered = visible();

    // Back to unavailable, then preview mode shows all and exiting preview re-applies filter immediately.
    update("sensor.filtered", "unavailable");
    const afterFilteredHidden = visible();
    update("sensor.filtered", "unknown");
    card.preview = true;
    const inPreview = visible();
    card.preview = false;
    const afterPreview = visible();

    // Clearing hass explicitly clears the renderer snapshot and removes stale state displays.
    card.hass = undefined;
    const afterClear = { hassCleared: tile.hass === undefined, visible: visible() };

    const sameControl = tile === card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer") &&
      control !== null && control === tile.renderRoot.querySelector("multi-entity-tile-feature");
    card.remove();
    return {
      initial, unrelated, whileVisHidden, whileValueHidden,
      unlockedStillUnavailable, recovered, afterFilteredHidden, inPreview, afterPreview, afterClear, sameControl,
    };
  });
  assert.deepEqual(result, {
    initial: [],
    unrelated: { writes: 0, evaluations: 0 },
    whileVisHidden: { writes: 0, evaluations: 0, visible: [] },
    whileValueHidden: { writes: 0, evaluations: 0, visible: [] },
    unlockedStillUnavailable: { writes: 0, visible: [] },
    recovered: [["sensor.gated", "75"], ["sensor.filtered", "99"]],
    afterFilteredHidden: [["sensor.gated", "75"]],
    inPreview: [["sensor.gated", "75"], ["sensor.filtered", "unknown"]],
    afterPreview: [["sensor.gated", "75"]],
    afterClear: { hassCleared: true, visible: [] },
    sameControl: true,
  });
});

test("state editor toggles hide_unknown and hide_unavailable, cleans false values, preserves drafts and localizes labels", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "light.desk",
      states: [
        { entity: "sensor.progress", label: "Job", hide_unknown: true },
        { entity: "switch.desk" },
      ],
    });
    const saved: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      saved.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;
    root.querySelector<FixtureElement>('.state-entries [data-action="edit"]')!.click();
    const detail = root.querySelector<FixtureElement>(".state-detail")!;
    const form = detail.querySelector<FixtureElement>("ha-form")!;

    const schemaFields = ["hide_unknown", "hide_unavailable"].map((name) =>
      form.schema.find((field) => field.name === name)?.selector,
    );
    const enLabels = [form.computeLabel({ name: "hide_unknown" }), form.computeLabel({ name: "hide_unavailable" })];

    // Switch language dynamically to pt-BR.
    editor.hass = window.makeHass({ language: "pt-BR" });
    const ptLabels = [form.computeLabel({ name: "hide_unknown" }), form.computeLabel({ name: "hide_unavailable" })];

    // Toggle hide_unavailable on, verify saved.
    form.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...form.data, hide_unavailable: true } },
    }));
    const bothEnabled = saved.at(-1)?.states?.[0];

    // Invalid draft preserves hide_unknown/hide_unavailable in form.data without publishing.
    const countBeforeInvalid = saved.length;
    form.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...form.data, entity: "" } },
    }));
    const draftKept = form.data.hide_unknown === true && form.data.hide_unavailable === true &&
      saved.length === countBeforeInvalid;

    // Non-boolean flag triggers localized pt-BR error.
    form.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { entity: "sensor.progress", hide_unknown: "yes" } },
    }));
    const ptFlagError = detail.querySelector<HTMLElement>(".hint")!.textContent;

    // Recover valid entity with both flags true, then reorder via drag-and-drop.
    form.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { entity: "sensor.progress", label: "Job", hide_unknown: true, hide_unavailable: true } },
    }));
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelector<FixtureElement>(".states-sortable")!.dispatchEvent(new CustomEvent("item-moved", {
      detail: { oldIndex: 0, newIndex: 1 },
    }));
    await Promise.resolve();
    const afterReorder = saved.at(-1)?.states;

    // Reopen moved entry and toggle both flags off: false keys must be omitted from saved YAML.
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="edit"]')[1]!.click();
    const movedForm = root.querySelector<FixtureElement>(".state-detail ha-form")!;
    movedForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...movedForm.data, hide_unknown: false, hide_unavailable: false } },
    }));
    const cleaned = saved.at(-1)?.states?.[1];
    const hasFlags = [
      Object.hasOwn(cleaned ?? {}, "hide_unknown"),
      Object.hasOwn(cleaned ?? {}, "hide_unavailable"),
    ];
    editor.remove();
    return { schemaFields, enLabels, ptLabels, bothEnabled, draftKept, ptFlagError, afterReorder, cleaned, hasFlags };
  });
  assert.deepEqual(result.schemaFields, [{ boolean: {} }, { boolean: {} }]);
  assert.deepEqual(result.enLabels, ["Hide when unknown", "Hide when unavailable"]);
  assert.deepEqual(result.ptLabels, ["Ocultar quando desconhecido", "Ocultar quando indisponível"]);
  assert.deepEqual(result.bothEnabled, { entity: "sensor.progress", label: "Job", hide_unknown: true, hide_unavailable: true });
  assert.equal(result.draftKept, true);
  assert.match(result.ptFlagError!, /booleano.*hide_unknown/);
  assert.deepEqual(result.afterReorder, [
    { entity: "switch.desk" },
    { entity: "sensor.progress", label: "Job", hide_unknown: true, hide_unavailable: true },
  ]);
  assert.deepEqual(result.cleaned, { entity: "sensor.progress", label: "Job" });
  assert.deepEqual(result.hasFlags, [false, false]);
});

test("editor duplicates states immediately after original, deep-clones visibility, restores focus and reorders", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "light.desk",
      states: [
        {
          entity: "light.desk",
          attribute: "brightness",
          label: "Desk",
          hide_unknown: true,
          hide_unavailable: true,
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
        { entity: "sensor.progress", label: "Progress" },
      ],
    });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;
    const actionOrder = [...root.querySelectorAll<FixtureElement>(".state-entries .feature:first-child ha-icon-button")]
      .map((btn) => btn.dataset.action);

    // Duplicate the first state.
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="duplicate"]')[0]!.click();
    const openedCopy = !root.querySelector<FixtureElement>(".sub-view")!.hidden;
    const subTitle = root.querySelector<FixtureElement>(".sub-title")!.textContent;
    const afterDuplicate = structuredClone(published.at(-1)?.states);
    const domOrderAfterDuplicate = [...root.querySelectorAll<FixtureElement>(".state-entries .feature-title")]
      .map(({ textContent }) => textContent);

    // Edit copy's label and mutate copy's cloned visibility via the visibility editor.
    const copyForm = root.querySelector<FixtureElement>(".state-detail ha-form")!;
    const copyVisRef = copyForm.data.visibility;
    copyForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...copyForm.data, label: "Desk Copy", hide_unknown: false } },
    }));
    const visPanel = root.querySelector<FixtureElement>(".state-detail .visibility")!;
    visPanel.shadowRoot!.querySelector<FixtureElement>("button")!.click();
    await Promise.resolve();
    const visEditor = root.querySelector<FixtureElement>(".state-detail hui-card-visibility-editor")!;
    visEditor.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { visibility: [{ condition: "state", entity_id: "switch.desk", state: "on" }] } },
    }));
    // Mutating the old reference on copy must not affect the original or saved config.
    if (copyVisRef?.[0]) copyVisRef[0].state = "mutated";
    const afterEditCopy = structuredClone(published.at(-1)?.states);

    // Back restores focus to the copy row's edit button (index 1).
    const editButtons = [...root.querySelectorAll<FixtureElement>('.state-entries [data-action="edit"]')];
    for (const btn of editButtons) btn.tabIndex = 0;
    root.querySelector<FixtureElement>(".back-button")!.click();
    const focusOnCopy = root.activeElement === editButtons[1];

    // Keyboard reorder moves the copy from index 1 to index 2, then drag moves it to index 0.
    const handles = [...root.querySelectorAll<FixtureElement>(".state-entries .handle")];
    handles[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    const afterKeyMove = published.at(-1)!.states!.map(({ label }) => label);
    root.querySelector<FixtureElement>(".states-sortable")!.dispatchEvent(new CustomEvent("item-moved", {
      detail: { oldIndex: 2, newIndex: 0 },
    }));
    await Promise.resolve();
    const afterDragMove = published.at(-1)!.states!.map(({ label }) => label);
    const domSubtitlesAfterDrag = [...root.querySelectorAll<FixtureElement>(".state-entries .secondary")]
      .map(({ textContent }) => textContent);

    editor.remove();
    return {
      actionOrder, openedCopy, subTitle, afterDuplicate, domOrderAfterDuplicate,
      afterEditCopy, focusOnCopy, afterKeyMove, afterDragMove, domSubtitlesAfterDrag,
    };
  });
  assert.deepEqual(result.actionOrder, ["edit", "duplicate", "remove"]);
  assert.equal(result.openedCopy, true);
  assert.equal(result.subTitle, "light.desk");
  assert.deepEqual(result.domOrderAfterDuplicate, ["light.desk", "light.desk", "sensor.progress"]);
  assert.deepEqual(result.afterDuplicate, [
    {
      entity: "light.desk",
      attribute: "brightness",
      label: "Desk",
      hide_unknown: true,
      hide_unavailable: true,
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    {
      entity: "light.desk",
      attribute: "brightness",
      label: "Desk",
      hide_unknown: true,
      hide_unavailable: true,
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    { entity: "sensor.progress", label: "Progress" },
  ]);
  assert.deepEqual(result.afterEditCopy, [
    {
      entity: "light.desk",
      attribute: "brightness",
      label: "Desk",
      hide_unknown: true,
      hide_unavailable: true,
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    {
      entity: "light.desk",
      attribute: "brightness",
      label: "Desk Copy",
      hide_unavailable: true,
      visibility: [{ condition: "state", entity_id: "switch.desk", state: "on" }],
    },
    { entity: "sensor.progress", label: "Progress" },
  ]);
  assert.equal(result.focusOnCopy, true);
  assert.deepEqual(result.afterKeyMove, ["Desk", "Progress", "Desk Copy"]);
  assert.deepEqual(result.afterDragMove, ["Desk Copy", "Desk", "Progress"]);
  assert.deepEqual(result.domSubtitlesAfterDrag, [
    "Desk Copy · brightness · Conditional",
    "Desk · brightness · Conditional",
    "Progress",
  ]);
});

test("editor duplicates incomplete state drafts without publishing until fixed and supports removing uncommitted copies", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "light.desk",
      states: [
        {
          entity: "sensor.progress",
          label: "First",
          hide_unknown: true,
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
        { entity: "switch.desk", label: "Second" },
      ],
    });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;

    // Make the first state an invalid draft (missing entity, plus false flag to verify cleanup).
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="edit"]')[0]!.click();
    const firstForm = root.querySelector<FixtureElement>(".state-detail ha-form")!;
    firstForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...firstForm.data, entity: "", hide_unavailable: false } },
    }));
    root.querySelector<FixtureElement>(".back-button")!.click();

    // Duplicate the invalid draft: must NOT publish, opens detail view with hint and cloned fields.
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="duplicate"]')[0]!.click();
    const publishesAfterDup = published.length;
    const copyHint = root.querySelector<FixtureElement>(".state-detail .hint")!;
    const copyForm = root.querySelector<FixtureElement>(".state-detail ha-form")!;
    const copyDraft = structuredClone(copyForm.data);
    const hintShown = !copyHint.hidden && /entity/.test(copyHint.textContent);
    const rowCount = root.querySelectorAll(".state-entries .feature").length;

    // Back and duplicate again, then remove that extra uncommitted copy without publishing.
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="duplicate"]')[1]!.click();
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="remove"]')[2]!.click();
    const publishesAfterRemoveUncommitted = published.length;

    // Fix the uncommitted copy at index 1: must publish immediately after original (slot 1, before Second).
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="edit"]')[1]!.click();
    const fixForm = root.querySelector<FixtureElement>(".state-detail ha-form")!;
    fixForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...fixForm.data, entity: "light.desk", label: "Fixed Copy" } },
    }));
    const afterFix = structuredClone(published.at(-1)?.states);

    editor.remove();
    return {
      publishesAfterDup, copyDraft, hintShown, rowCount,
      publishesAfterRemoveUncommitted, afterFix,
    };
  });
  assert.equal(result.publishesAfterDup, 0);
  assert.equal(result.hintShown, true);
  assert.equal(result.rowCount, 3);
  assert.deepEqual(result.copyDraft, {
    label: "First",
    hide_unknown: true,
    visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
  });
  assert.equal(result.publishesAfterRemoveUncommitted, 0);
  assert.deepEqual(result.afterFix, [
    {
      entity: "sensor.progress",
      label: "First",
      hide_unknown: true,
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    {
      entity: "light.desk",
      label: "Fixed Copy",
      hide_unknown: true,
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    { entity: "switch.desk", label: "Second" },
  ]);
});

test("editor duplicates native controls with deep-cloned features and visibility, including absent hass entity", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "sensor.progress",
      controls: [
        {
          type: "native",
          entity: "light.desk",
          features: [{ type: "toggle" }, { type: "light-brightness" }],
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
        {
          type: "native",
          entity: "button.start",
          features: [{ type: "button" }],
        },
      ],
    });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;

    // Duplicate first native control.
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[0]!.click();
    const openedDetail = !root.querySelector<FixtureElement>(".sub-view")!.hidden;
    const picker = root.querySelector<FixtureElement>(".control-detail hui-card-features-editor")!;
    const pickerFeatures = structuredClone(picker.features);
    const afterDup = structuredClone(published.at(-1)?.controls);

    // Edit copy's features via sub-element saveConfig and features-changed, plus visibility.
    picker.dispatchEvent(new CustomEvent("features-changed", {
      detail: { features: [{ type: "toggle" }] },
    }));
    const visPanel = root.querySelector<FixtureElement>(".control-detail .visibility")!;
    visPanel.shadowRoot!.querySelector<FixtureElement>("button")!.click();
    await Promise.resolve();
    const visEditor = root.querySelector<FixtureElement>(".control-detail hui-card-visibility-editor")!;
    visEditor.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { visibility: [{ condition: "state", entity_id: "switch.desk", state: "on" }] } },
    }));
    const afterEditCopy = structuredClone(published.at(-1)?.controls);

    // Back restores focus to copy row's edit button, and keyboard reordering works.
    const editButtons = [...root.querySelectorAll<FixtureElement>('.entries [data-action="edit"]')];
    for (const btn of editButtons) btn.tabIndex = 0;
    root.querySelector<FixtureElement>(".back-button")!.click();
    const focusOnCopy = root.activeElement === editButtons[1];
    const handles = [...root.querySelectorAll<FixtureElement>(".entries .handle")];
    handles[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    const afterKeyMove = published.at(-1)!.controls!.map(({ entity }) => entity);

    // Temporarily remove button.start from hass.states and duplicate the committed button.start control:
    // unmodified committed controls must still duplicate and publish without failing feature-support checks.
    const reducedHass = window.makeHass({ language: "en" });
    delete reducedHass.states["button.start"];
    editor.hass = reducedHass;
    const countBeforeAbsent = published.length;
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[1]!.click();
    const publishedWhenAbsent = published.length > countBeforeAbsent;
    const hintHiddenWhenAbsent = root.querySelector<FixtureElement>(".control-detail .hint")!.hidden;
    const entitiesAfterAbsentDup = published.at(-1)!.controls!.map(({ entity }) => entity);

    editor.remove();
    return {
      openedDetail, pickerFeatures, afterDup, afterEditCopy, focusOnCopy, afterKeyMove,
      publishedWhenAbsent, hintHiddenWhenAbsent, entitiesAfterAbsentDup,
    };
  });
  assert.equal(result.openedDetail, true);
  assert.deepEqual(result.pickerFeatures, [{ type: "toggle" }, { type: "light-brightness" }]);
  assert.deepEqual(result.afterDup, [
    {
      type: "native",
      entity: "light.desk",
      features: [{ type: "toggle" }, { type: "light-brightness" }],
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    {
      type: "native",
      entity: "light.desk",
      features: [{ type: "toggle" }, { type: "light-brightness" }],
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    {
      type: "native",
      entity: "button.start",
      features: [{ type: "button" }],
    },
  ]);
  assert.deepEqual(result.afterEditCopy, [
    {
      type: "native",
      entity: "light.desk",
      features: [{ type: "toggle" }, { type: "light-brightness" }],
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    {
      type: "native",
      entity: "light.desk",
      features: [{ type: "toggle" }],
      visibility: [{ condition: "state", entity_id: "switch.desk", state: "on" }],
    },
    {
      type: "native",
      entity: "button.start",
      features: [{ type: "button" }],
    },
  ]);
  assert.equal(result.focusOnCopy, true);
  assert.deepEqual(result.afterKeyMove, ["light.desk", "button.start", "light.desk"]);
  assert.equal(result.publishedWhenAbsent, true);
  assert.equal(result.hintHiddenWhenAbsent, true);
  assert.deepEqual(result.entitiesAfterAbsentDup, ["light.desk", "button.start", "button.start", "light.desk"]);
});

test("editor duplicates legacy controls preserving kind and deep-cloning data and visibility", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "light.desk",
      controls: [
        {
          type: "action",
          entity: "light.desk",
          label: "Bright",
          perform_action: "light.turn_on",
          data: { brightness: 200, extra: { transition: 2 } },
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
        {
          type: "toggle",
          entity: "switch.desk",
          label: "Power",
          on_icon: "mdi:power-plug",
          off_icon: "mdi:power-plug-off",
        },
        {
          entity: "button.start",
          label: "Press",
        },
      ],
    });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;

    // Duplicate legacy action control (index 0).
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[0]!.click();
    const hasFeatureEditorForAction = Boolean(root.querySelector(".control-detail hui-card-features-editor"));
    const actionForm = root.querySelector<FixtureElement>(".control-detail ha-form")!;
    // Mutate nested data on copy and publish new data via value-changed.
    const copiedData = actionForm.data.data as { brightness: number; extra: { transition: number } };
    copiedData.extra.transition = 10;
    actionForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...actionForm.data, label: "Dim", data: { brightness: 50, extra: { transition: 5 } } } },
    }));
    const afterActionDup = structuredClone(published.at(-1)?.controls);

    // Return and duplicate legacy toggle control (now at index 2).
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[2]!.click();
    const hasFeatureEditorForToggle = Boolean(root.querySelector(".control-detail hui-card-features-editor"));
    const afterToggleDup = structuredClone(published.at(-1)?.controls);

    // Return and duplicate legacy implicit-type button control (now at index 4).
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[4]!.click();
    const afterButtonDup = structuredClone(published.at(-1)?.controls);

    editor.remove();
    return {
      hasFeatureEditorForAction, hasFeatureEditorForToggle,
      afterActionDup, afterToggleDup, afterButtonDup,
    };
  });
  assert.equal(result.hasFeatureEditorForAction, false);
  assert.equal(result.hasFeatureEditorForToggle, false);
  assert.deepEqual(result.afterActionDup, [
    {
      type: "action",
      entity: "light.desk",
      label: "Bright",
      perform_action: "light.turn_on",
      data: { brightness: 200, extra: { transition: 2 } },
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    {
      type: "action",
      entity: "light.desk",
      label: "Dim",
      perform_action: "light.turn_on",
      data: { brightness: 50, extra: { transition: 5 } },
      visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
    },
    {
      type: "toggle",
      entity: "switch.desk",
      label: "Power",
      on_icon: "mdi:power-plug",
      off_icon: "mdi:power-plug-off",
    },
    {
      entity: "button.start",
      label: "Press",
    },
  ]);
  assert.equal(result.afterToggleDup?.length, 5);
  assert.deepEqual(result.afterToggleDup?.[2], result.afterToggleDup?.[3]);
  assert.equal(result.afterButtonDup?.length, 6);
  assert.deepEqual(result.afterButtonDup?.[4], { entity: "button.start", label: "Press" });
  assert.deepEqual(result.afterButtonDup?.[5], { entity: "button.start", label: "Press" });
});

test("editor duplicates incomplete and invalid control drafts without publishing and handles removal and recovery", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "light.desk",
      controls: [
        { type: "native", entity: "light.desk", features: [{ type: "light-brightness" }] },
        { type: "action", entity: "light.desk", perform_action: "light.turn_on", label: "Run" },
      ],
    });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;

    // 1. Add an uncommitted native control (valid entity, no features), go back, duplicate it.
    root.querySelector<FixtureElement>(".add-control")!.click();
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[2]!.click();
    const emptyDupPublished = published.length;
    const emptyDupHintHidden = root.querySelector<FixtureElement>(".control-detail .hint")!.hidden;
    const emptyDupOpened = !root.querySelector<FixtureElement>(".sub-view")!.hidden;
    // Remove the uncommitted empty copy: must not publish.
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="remove"]')[3]!.click();
    const afterRemoveEmptyCopy = published.length;
    // Remove the original uncommitted control too.
    root.querySelectorAll<FixtureElement>('.entries [data-action="remove"]')[2]!.click();

    // 2. Edit first native control into an unsupported draft (switch.desk + light-brightness), duplicate it.
    root.querySelectorAll<FixtureElement>('.entries [data-action="edit"]')[0]!.click();
    const firstForm = root.querySelector<FixtureElement>(".control-detail ha-form")!;
    firstForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...firstForm.data, entity: "switch.desk" } },
    }));
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[0]!.click();
    const unsupportedDupPublished = published.length;
    const unsupportedHint = root.querySelector<FixtureElement>(".control-detail .hint")!.textContent;
    const unsupportedHintHidden = root.querySelector<FixtureElement>(".control-detail .hint")!.hidden;

    // Fix the unsupported copy by switching features to toggle: must publish at slot 1 (between light.desk and action).
    root.querySelector<FixtureElement>(".control-detail hui-card-features-editor")!.dispatchEvent(new CustomEvent("features-changed", {
      detail: { features: [{ type: "toggle" }] },
    }));
    const afterFixUnsupported = structuredClone(published.at(-1)?.controls);

    // 3. Edit legacy action control (now index 2) into invalid perform_action, duplicate it, then remove uncommitted copy.
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="edit"]')[2]!.click();
    const actionForm = root.querySelector<FixtureElement>(".control-detail ha-form")!;
    actionForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...actionForm.data, perform_action: "invalid" } },
    }));
    const countBeforeActionDup = published.length;
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[2]!.click();
    const invalidActionDupPublished = published.length - countBeforeActionDup;
    const invalidActionHint = root.querySelector<FixtureElement>(".control-detail .hint")!.textContent;
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="remove"]')[3]!.click();
    const invalidActionRemovePublished = published.length - countBeforeActionDup;

    // 4. Draft valid on duplication when source was uncommitted (e.g. hass entity appeared after failed draft edit).
    const missingHass = window.makeHass({ language: "en" });
    delete missingHass.states["switch.desk"];
    editor.hass = missingHass;
    root.querySelector<FixtureElement>(".add-control")!.click();
    const newForm = root.querySelector<FixtureElement>(".control-detail ha-form")!;
    newForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...newForm.data, entity: "switch.desk" } },
    }));
    root.querySelector<FixtureElement>(".control-detail hui-card-features-editor")!.dispatchEvent(new CustomEvent("features-changed", {
      detail: { features: [{ type: "toggle" }] },
    }));
    root.querySelector<FixtureElement>(".back-button")!.click();
    const countBeforeRecoveredDup = published.length;
    // Restore hass.states["switch.desk"] and duplicate the uncommitted valid draft.
    editor.hass = window.makeHass({ language: "en" });
    root.querySelectorAll<FixtureElement>('.entries [data-action="duplicate"]')[3]!.click();
    const recoveredDupPublished = published.length - countBeforeRecoveredDup;
    const recoveredLastControl = structuredClone(published.at(-1)?.controls?.at(-1));

    editor.remove();
    return {
      emptyDupPublished, emptyDupHintHidden, emptyDupOpened, afterRemoveEmptyCopy,
      unsupportedDupPublished, unsupportedHint, unsupportedHintHidden, afterFixUnsupported,
      invalidActionDupPublished, invalidActionHint, invalidActionRemovePublished,
      recoveredDupPublished, recoveredLastControl,
    };
  });
  assert.equal(result.emptyDupPublished, 0);
  assert.equal(result.emptyDupHintHidden, true);
  assert.equal(result.emptyDupOpened, true);
  assert.equal(result.afterRemoveEmptyCopy, 0);
  assert.equal(result.unsupportedDupPublished, 0);
  assert.equal(result.unsupportedHintHidden, false);
  assert.match(result.unsupportedHint, /light-brightness/);
  assert.deepEqual(result.afterFixUnsupported, [
    { type: "native", entity: "light.desk", features: [{ type: "light-brightness" }] },
    { type: "native", entity: "switch.desk", features: [{ type: "toggle" }] },
    { type: "action", entity: "light.desk", perform_action: "light.turn_on", label: "Run" },
  ]);
  assert.equal(result.invalidActionDupPublished, 0);
  assert.match(result.invalidActionHint, /domain\.action/);
  assert.equal(result.invalidActionRemovePublished, 0);
  assert.equal(result.recoveredDupPublished, 1);
  assert.deepEqual(result.recoveredLastControl, {
    type: "native",
    entity: "switch.desk",
    features: [{ type: "toggle" }],
  });
});

test("editor localizes duplicate button labels in EN and dynamically in pt-BR for states and controls", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "light.desk",
      states: [{ entity: "sensor.progress" }],
      controls: [{ type: "native", entity: "switch.desk", features: [{ type: "toggle" }] }],
    });
    const root = editor.shadowRoot;
    const readLabels = () => ({
      state: root.querySelector<FixtureElement>('.state-entries [data-action="duplicate"]')!.label,
      control: root.querySelector<FixtureElement>('.entries [data-action="duplicate"]')!.label,
    });
    const en = readLabels();
    editor.hass = window.makeHass({ language: "pt-BR" });
    const pt = readLabels();
    editor.remove();
    return { en, pt };
  });
  assert.deepEqual(result, {
    en: { state: "Duplicate state", control: "Duplicate control" },
    pt: { state: "Duplicar estado", control: "Duplicar controle" },
  });
});

test("editor preview conditions toggle lifecycle follows conditional and value-filtered entries and localizes", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(structuredClone(detail.config));
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;
    const toggle = root.querySelector<FixtureElement>(".preview-conditions")!;
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    document.body.append(card);
    card.preview = true;
    card.hass = editor.hass;

    // 1. Plain card: toggle stays hidden.
    editor.setConfig({
      entity: "light.desk",
      states: [{ entity: "sensor.progress" }],
      controls: [{ type: "native", entity: "switch.desk", features: [{ type: "toggle" }] }],
    });
    const plainHidden = toggle.hidden;

    // 2. State with hide_unavailable makes toggle visible with EN labels.
    const filteredStateConfig: CardConfig = {
      entity: "light.desk",
      states: [{ entity: "sensor.progress", hide_unavailable: true }],
    };
    const unavailableHass = window.makeHass({ language: "en" });
    unavailableHass.states["sensor.progress"] = { entity_id: "sensor.progress", state: "unavailable" };
    editor.hass = unavailableHass;
    card.hass = unavailableHass;
    editor.setConfig(filteredStateConfig);
    card.setConfig(filteredStateConfig);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const filteredVisible = !toggle.hidden;
    const enLabel = toggle.computeLabel({ name: "preview_conditions" });
    const enHelper = toggle.computeHelper({ name: "preview_conditions" });
    const unknownLabel = toggle.computeLabel({ name: "other" });
    const unknownHelper = toggle.computeHelper({ name: "other" });

    // Switch to pt-BR and verify dynamic localization.
    const ptHass = window.makeHass({ language: "pt-BR" });
    ptHass.states["sensor.progress"] = { entity_id: "sensor.progress", state: "unavailable" };
    editor.hass = ptHass;
    const ptLabel = toggle.computeLabel({ name: "preview_conditions" });
    const ptHelper = toggle.computeHelper({ name: "preview_conditions" });

    // Turn live preview ON -> card hides unavailable state, no config-changed emitted.
    const tileStates = () => card.shadowRoot
      .querySelector<FixtureElement>("multi-entity-tile-renderer")!
      .renderRoot.querySelectorAll("state-display").length;
    const statesWhenPreviewOff = tileStates();
    const publishedBeforeToggle = published.length;
    toggle.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { preview_conditions: true } } }));
    const publishedAfterToggle = published.length;
    const statesWhenPreviewOn = tileStates();

    // Enable hide_state: true via content form -> toggle hides, resets to false and unregisters bridge.
    const contentForm = root.querySelector<FixtureElement>(".content")!;
    contentForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...contentForm.data, hide_state: true } },
    }));
    const hiddenAfterHideState = toggle.hidden;
    const dataAfterHideState = toggle.data.preview_conditions;
    const publishedHasPreviewKey = Object.hasOwn(published.at(-1) ?? {}, "preview_conditions");

    // 3. With hide_state: true AND a conditional control, toggle stays visible.
    editor.setConfig({
      entity: "light.desk",
      hide_state: true,
      states: [{ entity: "sensor.progress", hide_unavailable: true }],
      controls: [{
        type: "native",
        entity: "switch.desk",
        features: [{ type: "toggle" }],
        visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
      }],
    });
    const visibleWithControlAndHideState = !toggle.hidden;

    // Removing the only conditional control hides toggle and resets it to false.
    toggle.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { preview_conditions: true } } }));
    const activeBeforeRemove = toggle.data.preview_conditions;
    root.querySelector<FixtureElement>('.entries [data-action="remove"]')!.click();
    const hiddenAfterRemoveControl = toggle.hidden;
    const dataAfterRemoveControl = toggle.data.preview_conditions;

    // 4. State with hide_unknown also shows toggle.
    editor.setConfig({
      entity: "light.desk",
      states: [{ entity: "sensor.progress", hide_unknown: true }],
    });
    const visibleWithHideUnknown = !toggle.hidden;

    editor.remove();
    card.remove();
    return {
      plainHidden, filteredVisible, enLabel, enHelper, unknownLabel, unknownHelper, ptLabel, ptHelper,
      publishedDelta: publishedAfterToggle - publishedBeforeToggle, statesWhenPreviewOff, statesWhenPreviewOn,
      hiddenAfterHideState, dataAfterHideState, publishedHasPreviewKey,
      visibleWithControlAndHideState, activeBeforeRemove, hiddenAfterRemoveControl, dataAfterRemoveControl,
      visibleWithHideUnknown,
    };
  });
  assert.deepEqual(result, {
    plainHidden: true,
    filteredVisible: true,
    enLabel: "Preview live conditions",
    enHelper: "Apply visibility and state filters in preview without changing YAML.",
    unknownLabel: undefined,
    unknownHelper: undefined,
    ptLabel: "Pré-visualizar condições reais",
    ptHelper: "Aplica visibilidade e filtros de estado na prévia sem alterar o YAML.",
    publishedDelta: 0,
    statesWhenPreviewOff: 1,
    statesWhenPreviewOn: 0,
    hiddenAfterHideState: true,
    dataAfterHideState: false,
    publishedHasPreviewKey: false,
    visibleWithControlAndHideState: true,
    activeBeforeRemove: true,
    hiddenAfterRemoveControl: true,
    dataAfterRemoveControl: false,
    visibleWithHideUnknown: true,
  });
});

test("live condition preview evaluates matching preview cards safely, syncs edits, isolates other cards and cleans up", async () => {
  const result = await page.evaluate(async () => {
    const hass = window.makeHass({ language: "en" });
    hass.states["sensor.progress"] = { entity_id: "sensor.progress", state: "unavailable" };

    const configA: CardConfig = {
      entity: "light.desk",
      features_position: "bottom",
      states: [
        { entity: "light.desk" },
        { entity: "switch.desk", visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }] },
        { entity: "sensor.progress", hide_unavailable: true },
      ],
      controls: [
        { type: "native", entity: "lock.desk", features: [{ type: "lock-commands" }] },
        {
          type: "native",
          entity: "button.start",
          features: [{ type: "button" }],
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
      ],
    };
    const configB: CardConfig = {
      entity: "switch.desk",
      features_position: "bottom",
      controls: [{
        type: "native",
        entity: "button.start",
        features: [{ type: "button" }],
        visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
      }],
    };

    const cardA = document.createElement("multi-entity-tile") as FixtureElement;
    const cardB = document.createElement("multi-entity-tile") as FixtureElement;
    cardA.preview = true;
    cardB.preview = true;
    document.body.append(cardA, cardB);
    cardA.setConfig(configA);
    cardB.setConfig(configB);
    cardA.hass = hass;
    cardB.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");

    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = hass;
    editor.setConfig(configA);

    let configChanges = 0;
    editor.addEventListener("config-changed", ({ detail }) => {
      configChanges++;
      cardA.setConfig(structuredClone(detail.config));
      editor.setConfig(structuredClone(detail.config));
    });

    let cardUpdates = 0;
    cardA.addEventListener("card-updated", () => { cardUpdates++; });

    const inspect = (card: FixtureElement) => {
      const tile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
      return {
        inert: tile.inert,
        rows: card.getGridOptions().rows,
        controls: (tile._config.features ?? []).map((f) => f.entity),
        states: [...tile.renderRoot.querySelectorAll<FixtureElement>("state-display")].map((node) => node.stateObj?.entity_id),
      };
    };

    const beforeToggleA = inspect(cardA);
    const beforeToggleB = inspect(cardB);

    // Toggle live preview ON: cardA filters states + controls & updates grid height, stays inert; cardB unaffected.
    const toggle = editor.shadowRoot.querySelector<FixtureElement>(".preview-conditions")!;
    toggle.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { preview_conditions: true } } }));
    const configChangesOnToggle = configChanges;
    const updatesOnToggle = cardUpdates;
    const liveOnA = inspect(cardA);
    const liveOnB = inspect(cardB);

    // Card connected while live preview is already active picks it up immediately on connect.
    const cardC = document.createElement("multi-entity-tile") as FixtureElement;
    cardC.preview = true;
    cardC.setConfig(configA);
    cardC.hass = hass;
    document.body.append(cardC);
    await Promise.resolve();
    const connectedWhileLiveC = inspect(cardC);

    // Leaving preview mode on cardC unsubscribes cleanly; disconnecting also unsubscribes cleanly.
    cardC.preview = false;
    const nonPreviewInertC = cardC.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!.inert;
    cardC.preview = true;
    cardC.remove();

    // Editing a state filter while live preview is ON keeps cardA in sync immediately.
    editor.shadowRoot.querySelectorAll<FixtureElement>('.state-entries [data-action="edit"]')[2]!.click();
    const stateForm = editor.shadowRoot.querySelector<FixtureElement>(".state-detail ha-form")!;
    stateForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...stateForm.data, hide_unavailable: false } },
    }));
    const afterEditFilterA = inspect(cardA);

    // Toggle OFF restores all controls & states immediately without dispatching config-changed.
    editor.shadowRoot.querySelector<FixtureElement>(".back-button")!.click();
    const configChangesBeforeOff = configChanges;
    const updatesBeforeOff = cardUpdates;
    toggle.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { preview_conditions: false } } }));
    const configChangesOnOff = configChanges - configChangesBeforeOff;
    const updatesOnOff = cardUpdates - updatesBeforeOff;
    const liveOffA = inspect(cardA);

    // Toggle ON again, then detach editor -> preview card immediately restores all items and toggle resets.
    toggle.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { preview_conditions: true } } }));
    const liveAgainA = inspect(cardA);
    editor.remove();
    const afterEditorRemoveA = inspect(cardA);
    const toggleAfterRemove = toggle.data.preview_conditions;

    cardA.remove();
    cardB.remove();
    return {
      beforeToggleA, beforeToggleB, configChangesOnToggle, updatesOnToggle,
      liveOnA, liveOnB, connectedWhileLiveC, nonPreviewInertC,
      afterEditFilterA, configChangesOnOff, updatesOnOff, liveOffA,
      liveAgainA, afterEditorRemoveA, toggleAfterRemove,
    };
  });
  assert.deepEqual(result.beforeToggleA, {
    inert: true,
    rows: 3,
    controls: ["lock.desk", "button.start"],
    states: ["light.desk", "switch.desk", "sensor.progress"],
  });
  assert.deepEqual(result.beforeToggleB.controls, ["button.start"]);
  assert.equal(result.configChangesOnToggle, 0);
  assert.equal(result.updatesOnToggle, 1);
  assert.deepEqual(result.liveOnA, {
    inert: true,
    rows: 2,
    controls: ["lock.desk"],
    states: ["light.desk"],
  });
  assert.deepEqual(result.liveOnB.controls, ["button.start"]);
  assert.deepEqual(result.connectedWhileLiveC, {
    inert: true,
    rows: 2,
    controls: ["lock.desk"],
    states: ["light.desk"],
  });
  assert.equal(result.nonPreviewInertC, false);
  assert.deepEqual(result.afterEditFilterA, {
    inert: true,
    rows: 2,
    controls: ["lock.desk"],
    states: ["light.desk", "sensor.progress"],
  });
  assert.equal(result.configChangesOnOff, 0);
  assert.equal(result.updatesOnOff, 1);
  assert.deepEqual(result.liveOffA, {
    inert: true,
    rows: 3,
    controls: ["lock.desk", "button.start"],
    states: ["light.desk", "switch.desk", "sensor.progress"],
  });
  assert.deepEqual(result.liveAgainA.controls, ["lock.desk"]);
  assert.deepEqual(result.afterEditorRemoveA, {
    inert: true,
    rows: 3,
    controls: ["lock.desk", "button.start"],
    states: ["light.desk", "switch.desk", "sensor.progress"],
  });
  assert.equal(result.toggleAfterRemove, false);
});

test("live hass updates filter strictly across preview card and editor row observers and reconnect cleanly", async () => {
  const result = await page.evaluate(async () => {
    let evaluations = 0;
    const hook = window.installNativeVisibility(([condition], hass) => {
      evaluations++;
      const entity = typeof condition.entity_id === "string" ? condition.entity_id : undefined;
      return Boolean(entity && hass.states[entity]?.state === condition.state);
    });

    let hass = window.makeHass({ language: "en" });
    hass.states["sensor.other"] = { entity_id: "sensor.other", state: "1" };

    const config: CardConfig = {
      entity: "light.desk",
      states: [
        { entity: "light.desk" },
        { entity: "switch.desk", visibility: [{ condition: "state", entity_id: "switch.desk", state: "on" }] },
        { entity: "sensor.progress", hide_unavailable: true },
      ],
      controls: [{
        type: "native",
        entity: "button.start",
        features: [{ type: "button" }],
        visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
      }],
    };

    const card = document.createElement("multi-entity-tile") as FixtureElement;
    card.preview = true;
    document.body.append(card);
    card.setConfig(config);
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");

    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = hass;
    editor.setConfig(config);

    // Enable live condition preview.
    editor.shadowRoot.querySelector<FixtureElement>(".preview-conditions")!.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: { preview_conditions: true } } }),
    );

    const readBadges = () => ({
      states: [...editor.shadowRoot.querySelectorAll<FixtureElement>(".state-entries .feature")].map((row) => ({
        isHidden: row.classList.contains("is-hidden"),
        badgeVisible: !row.querySelector<FixtureElement>(".hidden-badge")!.hidden,
      })),
      controls: [...editor.shadowRoot.querySelectorAll<FixtureElement>(".entries .feature")].map((row) => ({
        isHidden: row.classList.contains("is-hidden"),
        badgeVisible: !row.querySelector<FixtureElement>(".hidden-badge")!.hidden,
      })),
    });

    const initialBadges = readBadges();
    const listenersWithBoth = hook.listenerCount;

    // 20 unrelated hass.states changes produce 0 observer evaluations and 0 Tile hassWrites.
    const tile = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const writesBefore = tile().hassWrites;
    evaluations = 0;
    for (let i = 0; i < 20; i++) {
      hass = { ...hass, states: { ...hass.states, "sensor.other": { entity_id: "sensor.other", state: String(i) } } };
      card.hass = hass;
      editor.hass = hass;
    }
    const unrelatedEvaluations = evaluations;
    const unrelatedTileWrites = tile().hassWrites - writesBefore;

    // Changing sensor.progress to unavailable updates both preview card and editor badge with 0 observer evaluations.
    evaluations = 0;
    const tileBeforeValueFilter = tile();
    hass = { ...hass, states: { ...hass.states, "sensor.progress": { entity_id: "sensor.progress", state: "unavailable" } } };
    card.hass = hass;
    editor.hass = hass;
    const valueFilterEvaluations = evaluations;
    const tileKeptOnStateFilter = tile() === tileBeforeValueFilter;
    const cardStatesAfterUnavailable = [...tile().renderRoot.querySelectorAll<FixtureElement>("state-display")]
      .map((node) => node.stateObj?.entity_id);
    const badgesAfterUnavailable = readBadges();

    // Unlocking lock.desk reveals control in both preview card and editor badge.
    hass = { ...hass, states: { ...hass.states, "lock.desk": { entity_id: "lock.desk", state: "unlocked" } } };
    card.hass = hass;
    editor.hass = hass;
    const controlsAfterUnlock = (tile()._config.features ?? []).map((f) => f.entity);
    const badgesAfterUnlock = readBadges();

    // Detaching editor removes its native observers; reconnecting restores them cleanly.
    editor.remove();
    const listenersAfterEditorRemove = hook.listenerCount;
    document.body.append(editor);
    const listenersAfterEditorReconnect = hook.listenerCount;
    const badgesAfterReconnect = readBadges();

    editor.remove();
    card.remove();
    const listenersAfterAllRemoved = hook.listenerCount;

    return {
      initialBadges, listenersWithBoth, unrelatedEvaluations, unrelatedTileWrites,
      valueFilterEvaluations, tileKeptOnStateFilter, cardStatesAfterUnavailable, badgesAfterUnavailable,
      controlsAfterUnlock, badgesAfterUnlock,
      listenersAfterEditorRemove, listenersAfterEditorReconnect, badgesAfterReconnect, listenersAfterAllRemoved,
    };
  });
  assert.deepEqual(result.initialBadges, {
    states: [
      { isHidden: false, badgeVisible: false },
      { isHidden: true, badgeVisible: true },
      { isHidden: false, badgeVisible: false },
    ],
    controls: [{ isHidden: true, badgeVisible: true }],
  });
  // 2 observers on card + 2 observers on editor.
  assert.equal(result.listenersWithBoth, 4);
  assert.equal(result.unrelatedEvaluations, 0);
  assert.equal(result.unrelatedTileWrites, 0);
  assert.equal(result.valueFilterEvaluations, 0);
  assert.equal(result.tileKeptOnStateFilter, true);
  assert.deepEqual(result.cardStatesAfterUnavailable, ["light.desk"]);
  assert.deepEqual(result.badgesAfterUnavailable, {
    states: [
      { isHidden: false, badgeVisible: false },
      { isHidden: true, badgeVisible: true },
      { isHidden: true, badgeVisible: true },
    ],
    controls: [{ isHidden: true, badgeVisible: true }],
  });
  assert.deepEqual(result.controlsAfterUnlock, ["button.start"]);
  assert.deepEqual(result.badgesAfterUnlock.controls, [{ isHidden: false, badgeVisible: false }]);
  assert.equal(result.listenersAfterEditorRemove, 2);
  assert.equal(result.listenersAfterEditorReconnect, 4);
  assert.deepEqual(result.badgesAfterReconnect, result.badgesAfterUnlock);
  assert.equal(result.listenersAfterAllRemoved, 0);
});

test("editor row hidden badges handle visibility, hide_unknown/unavailable, preserve secondary text, clean up and localize", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    const hass = window.makeHass({ language: "en" });
    hass.states["sensor.progress"] = { entity_id: "sensor.progress", state: "unknown" };
    editor.hass = hass;
    editor.setConfig({
      entity: "light.desk",
      states: [
        { entity: "switch.desk", label: "Lamp", visibility: [{ condition: "state", state: "on" }] },
        { entity: "sensor.progress", label: "Progress", hide_unknown: true },
      ],
      controls: [
        {
          type: "native",
          entity: "button.start",
          features: [{ type: "button" }],
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
      ],
    });
    const root = editor.shadowRoot;
    const readRows = () => ({
      states: [...root.querySelectorAll<FixtureElement>(".state-entries .feature")].map((row) => ({
        secondary: row.querySelector(".secondary")!.textContent,
        badge: row.querySelector(".hidden-badge")!.textContent,
        badgeVisible: !row.querySelector<FixtureElement>(".hidden-badge")!.hidden,
        isHidden: row.classList.contains("is-hidden"),
      })),
      controls: [...root.querySelectorAll<FixtureElement>(".entries .feature")].map((row) => ({
        secondary: row.querySelector(".secondary")!.textContent,
        badge: row.querySelector(".hidden-badge")!.textContent,
        badgeVisible: !row.querySelector<FixtureElement>(".hidden-badge")!.hidden,
        isHidden: row.classList.contains("is-hidden"),
      })),
      observers: root.querySelectorAll("multi-entity-tile-visibility").length,
    });

    const initialEn = readRows();

    // Changing only the state label reuses the existing visibility observer node.
    const observerBeforeLabelEdit = root.querySelectorAll("multi-entity-tile-visibility")[0];
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="edit"]')[0]!.click();
    const stateForm = root.querySelector<FixtureElement>(".state-detail ha-form")!;
    stateForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...stateForm.data, label: "Desk lamp" } },
    }));
    const observerReused = root.querySelectorAll("multi-entity-tile-visibility")[0] === observerBeforeLabelEdit;

    // Localize dynamically to pt-BR.
    const ptHass = window.makeHass({ language: "pt-BR" });
    ptHass.states["sensor.progress"] = { entity_id: "sensor.progress", state: "unknown" };
    editor.hass = ptHass;
    const localizedPt = readRows();

    // Clearing hass hides badges cleanly; restoring hass restores them.
    editor.hass = undefined;
    const withoutHass = readRows();
    editor.hass = hass;
    const restoredHass = readRows();

    // Clearing visibility via visibility editor removes observer and hides badge.
    root.querySelector<FixtureElement>(".state-detail .visibility")!.shadowRoot!.querySelector<FixtureElement>("button")!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    root.querySelector<FixtureElement>(".state-detail hui-card-visibility-editor")!.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: { visibility: [] } } }),
    );
    root.querySelector<FixtureElement>(".back-button")!.click();
    const afterClearStateVisibility = readRows();

    // Removing conditional control row cleans up its observer immediately.
    root.querySelector<FixtureElement>('.entries [data-action="remove"]')!.click();
    const afterRemoveControl = readRows();

    editor.remove();
    return {
      initialEn, observerReused, localizedPt, withoutHass, restoredHass,
      afterClearStateVisibility, afterRemoveControl,
    };
  });

  assert.deepEqual(result.initialEn, {
    states: [
      { secondary: "Lamp · Conditional", badge: "Hidden now", badgeVisible: true, isHidden: true },
      { secondary: "Progress", badge: "Hidden now", badgeVisible: true, isHidden: true },
    ],
    controls: [
      { secondary: "button · Conditional", badge: "Hidden now", badgeVisible: true, isHidden: true },
    ],
    observers: 2,
  });
  assert.equal(result.observerReused, true);
  assert.deepEqual(result.localizedPt.states[0], {
    secondary: "Desk lamp · Condicional",
    badge: "Oculto agora",
    badgeVisible: true,
    isHidden: true,
  });
  assert.equal(result.localizedPt.controls[0]?.badge, "Oculto agora");
  assert.equal(result.withoutHass.states.every((s) => !s.badgeVisible && !s.isHidden), true);
  assert.equal(result.withoutHass.controls[0]?.badgeVisible, false);
  assert.equal(result.restoredHass.states.every((s) => s.badgeVisible && s.isHidden), true);
  assert.equal(result.afterClearStateVisibility.states[0]?.badgeVisible, false);
  assert.equal(result.afterClearStateVisibility.states[0]?.isHidden, false);
  assert.equal(result.afterClearStateVisibility.observers, 1);
  assert.equal(result.afterRemoveControl.observers, 0);
});

test("editor shows non-blocking top warning banner across card sources, states, controls and visibility", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "light.missing_primary",
      icon_entity: "light.missing_icon",
      title_entity: "sensor.missing_title",
      more_info_entity: "switch.missing_more_info",
      states: [
        { entity: "sensor.missing_state" },
        {
          entity: "light.desk",
          visibility: [{ condition: "state", entity_id: "binary_sensor.missing_state_vis", state: "v2.1" }],
        },
      ],
      controls: [
        {
          type: "toggle",
          entity: "switch.missing_ctrl",
          visibility: [{ condition: "state", entity_id: "light.missing_primary", state: "on" }],
        },
        {
          type: "native",
          entity: "button.start",
          features: [{ type: "button" }],
          visibility: [
            { condition: "numeric_state", entity_id: "sensor.missing_ctrl_vis", above: "0.5", below: "input_number.missing_limit" },
            { condition: "location", target: { entity_id: "zone.missing_office" } },
            { condition: "and", conditions: [{ condition: "not", conditions: { condition: "state", entity_id: "binary_sensor.missing_nested", state: "on" } }] },
            { condition: "sun", after: "sunset" },
          ],
        },
      ],
    });

    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });

    const root = editor.shadowRoot;
    const banner = root.querySelector<FixtureElement>(".missing-warning")!;
    const bannerText = root.querySelector<FixtureElement>(".missing-warning-text")!;
    const initialBanner = {
      hidden: banner.hidden,
      role: banner.getAttribute("role"),
      text: bannerText.textContent,
    };

    // Editing content while entities are missing remains non-blocking and publishes config-changed.
    const contentForm = root.querySelector<FixtureElement>(".content")!;
    contentForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...contentForm.data, name: "Still editable", icon_entity: "light.desk" } },
    }));
    const publishedAfterContentEdit = published.at(-1)?.name;
    const bannerAfterFixingIcon = bannerText.textContent;

    // Reordering and duplicating states while entities are missing still publish normally.
    root.querySelector<FixtureElement>(".state-entries .handle")!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown" }),
    );
    const publishedCountAfterReorder = published.length;
    root.querySelector<FixtureElement>('.state-entries [data-action="duplicate"]')!.click();
    const publishedCountAfterDuplicate = published.length;
    root.querySelector<FixtureElement>(".back-button")!.click();

    // Switching every reference to existing entities clears the banner.
    editor.setConfig({
      entity: "light.desk",
      icon_entity: "light.desk",
      title_entity: "light.desk",
      more_info_entity: "lock.desk",
      states: [{ entity: "sensor.progress" }],
      controls: [{ type: "toggle", entity: "switch.desk" }],
    });
    const clearedBanner = { hidden: banner.hidden, text: bannerText.textContent };

    editor.remove();
    return {
      initialBanner,
      publishedAfterContentEdit,
      bannerAfterFixingIcon,
      publishedCountAfterReorder,
      publishedCountAfterDuplicate,
      clearedBanner,
    };
  });

  assert.deepEqual(result.initialBanner, {
    hidden: false,
    role: "status",
    text: "Missing entities: light.missing_primary, light.missing_icon, sensor.missing_title, switch.missing_more_info, sensor.missing_state, binary_sensor.missing_state_vis, switch.missing_ctrl, sensor.missing_ctrl_vis, input_number.missing_limit, zone.missing_office, binary_sensor.missing_nested, sun.sun",
  });
  assert.equal(result.publishedAfterContentEdit, "Still editable");
  assert.equal(
    result.bannerAfterFixingIcon,
    "Missing entities: light.missing_primary, sensor.missing_title, switch.missing_more_info, sensor.missing_state, binary_sensor.missing_state_vis, switch.missing_ctrl, sensor.missing_ctrl_vis, input_number.missing_limit, zone.missing_office, binary_sensor.missing_nested, sun.sun",
  );
  assert.equal(result.publishedCountAfterReorder, 2);
  assert.equal(result.publishedCountAfterDuplicate, 3);
  assert.deepEqual(result.clearedBanner, { hidden: true, text: "" });
});

test("editor marks missing state and control rows, coexists with hidden badges, and updates detail hints", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    const hass = window.makeHass({ language: "en" });
    editor.hass = hass;
    editor.setConfig({
      entity: "light.desk",
      states: [
        { entity: "sensor.gone_state", label: "Temp" },
        {
          entity: "switch.desk",
          label: "Desk",
          visibility: [{ condition: "state", entity_id: "binary_sensor.gone_vis", state: "on" }],
        },
        { entity: "sensor.progress", label: "OK" },
      ],
      controls: [
        {
          type: "toggle",
          entity: "switch.gone_ctrl",
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
        {
          type: "native",
          entity: "button.start",
          features: [{ type: "button" }],
          visibility: [{ condition: "state", entity_id: "sensor.gone_ctrl_vis", state: "on" }],
        },
      ],
    });

    const root = editor.shadowRoot;
    const readRow = (row: FixtureElement) => ({
      isMissing: row.classList.contains("is-missing"),
      isHidden: row.classList.contains("is-hidden"),
      secondary: row.querySelector(".secondary")!.textContent,
      missingBadgeVisible: !row.querySelector<FixtureElement>(".missing-badge")!.hidden,
      missingBadgeText: row.querySelector(".missing-badge")!.textContent,
      missingBadgeTitle: row.querySelector<FixtureElement>(".missing-badge")!.title,
      hiddenBadgeVisible: !row.querySelector<FixtureElement>(".hidden-badge")!.hidden,
    });
    const stateRows = () => [...root.querySelectorAll<FixtureElement>(".state-entries .feature")].map(readRow);
    const controlRows = () => [...root.querySelectorAll<FixtureElement>(".entries .feature")].map(readRow);

    const initialStates = stateRows();
    const initialControls = controlRows();

    // Open state row missing only in visibility: detail .missing-hint shows warning, .hint stays hidden.
    root.querySelectorAll<FixtureElement>('.state-entries [data-action="edit"]')[1]!.click();
    const stateDetailHint = {
      missingHidden: root.querySelector<FixtureElement>(".state-detail .missing-hint")!.hidden,
      missingText: root.querySelector(".state-detail .missing-hint")!.textContent,
      errorHintHidden: root.querySelector<FixtureElement>(".state-detail .hint")!.hidden,
    };
    root.querySelector<FixtureElement>(".back-button")!.click();

    // Open control row missing its own entity: detail .missing-hint shows warning, .hint stays hidden.
    root.querySelectorAll<FixtureElement>('.entries [data-action="edit"]')[0]!.click();
    const controlDetailHint = {
      missingHidden: root.querySelector<FixtureElement>(".control-detail .missing-hint")!.hidden,
      missingText: root.querySelector(".control-detail .missing-hint")!.textContent,
      errorHintHidden: root.querySelector<FixtureElement>(".control-detail .hint")!.hidden,
    };

    // Editing control entity to an existing entity clears that row's warning immediately.
    const ctrlForm = root.querySelector<FixtureElement>(".control-detail ha-form")!;
    ctrlForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...ctrlForm.data, entity: "switch.desk" } },
    }));
    const afterFixingControl = {
      missingHidden: root.querySelector<FixtureElement>(".control-detail .missing-hint")!.hidden,
      rowMissing: root.querySelectorAll<FixtureElement>(".entries .feature")[0]!.classList.contains("is-missing"),
    };
    root.querySelector<FixtureElement>(".back-button")!.click();

    // Uncommitted native control draft pointing to a missing entity still updates warnings & cleans up on remove.
    root.querySelector<FixtureElement>(".add-control")!.click();
    const draftForm = root.querySelector<FixtureElement>(".control-detail ha-form")!;
    draftForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...draftForm.data, entity: "light.draft_missing" } },
    }));
    const draftWarning = {
      detailText: root.querySelector(".control-detail .missing-hint")!.textContent,
      bannerHasDraft: root.querySelector(".missing-warning-text")!.textContent!.includes("light.draft_missing"),
    };
    root.querySelector<FixtureElement>(".back-button")!.click();
    root.querySelectorAll<FixtureElement>('.entries [data-action="remove"]')[2]!.click();
    const bannerAfterRemovingDraft = root.querySelector(".missing-warning-text")!.textContent!.includes("light.draft_missing");

    editor.remove();
    return {
      initialStates, initialControls, stateDetailHint, controlDetailHint,
      afterFixingControl, draftWarning, bannerAfterRemovingDraft,
    };
  });

  assert.deepEqual(result.initialStates, [
    {
      isMissing: true, isHidden: false, secondary: "Temp",
      missingBadgeVisible: true, missingBadgeText: "Missing entity",
      missingBadgeTitle: "Missing entity: sensor.gone_state", hiddenBadgeVisible: false,
    },
    {
      isMissing: true, isHidden: true, secondary: "Desk · Conditional",
      missingBadgeVisible: true, missingBadgeText: "Missing entity",
      missingBadgeTitle: "Missing entity: binary_sensor.gone_vis", hiddenBadgeVisible: true,
    },
    {
      isMissing: false, isHidden: false, secondary: "OK",
      missingBadgeVisible: false, missingBadgeText: "Missing entity",
      missingBadgeTitle: "", hiddenBadgeVisible: false,
    },
  ]);
  assert.deepEqual(result.initialControls, [
    {
      isMissing: true, isHidden: true, secondary: "Toggle / Lock · Conditional",
      missingBadgeVisible: true, missingBadgeText: "Missing entity",
      missingBadgeTitle: "Missing entity: switch.gone_ctrl", hiddenBadgeVisible: true,
    },
    {
      isMissing: true, isHidden: true, secondary: "button · Conditional",
      missingBadgeVisible: true, missingBadgeText: "Missing entity",
      missingBadgeTitle: "Missing entity: sensor.gone_ctrl_vis", hiddenBadgeVisible: true,
    },
  ]);
  assert.deepEqual(result.stateDetailHint, {
    missingHidden: false,
    missingText: "Missing entity: binary_sensor.gone_vis",
    errorHintHidden: true,
  });
  assert.deepEqual(result.controlDetailHint, {
    missingHidden: false,
    missingText: "Missing entity: switch.gone_ctrl",
    errorHintHidden: true,
  });
  assert.deepEqual(result.afterFixingControl, { missingHidden: true, rowMissing: false });
  assert.deepEqual(result.draftWarning, {
    detailText: "Missing entity: light.draft_missing",
    bannerHasDraft: true,
  });
  assert.equal(result.bannerAfterRemovingDraft, false);
});

test("editor missing-entity warnings filter hass updates strictly, handle undefined hass and localize dynamically", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.setConfig({
      entity: "light.desk",
      states: [{ entity: "sensor.temp_missing" }],
      controls: [{ type: "toggle", entity: "switch.desk" }],
    });

    const root = editor.shadowRoot;
    const banner = root.querySelector<FixtureElement>(".missing-warning")!;
    const bannerText = root.querySelector<FixtureElement>(".missing-warning-text")!;
    const stateRow = root.querySelector<FixtureElement>(".state-entries .feature")!;
    const stateBadge = stateRow.querySelector<FixtureElement>(".missing-badge")!;
    const controlRow = root.querySelector<FixtureElement>(".entries .feature")!;

    // Open state detail to keep .missing-hint mounted in DOM for MutationObserver and localization checks.
    stateRow.querySelector<FixtureElement>('[data-action="edit"]')!.click();
    const stateDetailHint = root.querySelector<FixtureElement>(".state-detail .missing-hint")!;
    root.querySelector<FixtureElement>(".back-button")!.click();

    // No warnings when hass is undefined.
    const withoutHassInitially = {
      bannerHidden: banner.hidden,
      rowMissing: stateRow.classList.contains("is-missing"),
      badgeHidden: stateBadge.hidden,
      detailHidden: stateDetailHint.hidden,
    };

    // Setting hass shows the EN warning.
    let hass = window.makeHass({ language: "en" });
    hass.states["sensor.unrelated"] = { entity_id: "sensor.unrelated", state: "0" };
    editor.hass = hass;
    const enSingle = {
      bannerHidden: banner.hidden,
      bannerText: bannerText.textContent,
      badgeText: stateBadge.textContent,
      badgeTitle: stateBadge.title,
      detailText: stateDetailHint.textContent,
    };

    // Observe mutations on banner, state row, and detail hint during unrelated + existing-entity value updates.
    let mutations = 0;
    const observer = new MutationObserver((records) => { mutations += records.length; });
    const opts = { attributes: true, childList: true, characterData: true, subtree: true };
    observer.observe(banner, opts);
    observer.observe(stateBadge, opts);
    observer.observe(stateDetailHint, opts);

    let bannerTextWrites = 0;
    const textDesc = Object.getOwnPropertyDescriptor(Node.prototype, "textContent")!;
    Object.defineProperty(bannerText, "textContent", {
      configurable: true,
      get() { return textDesc.get!.call(this); },
      set(value) { bannerTextWrites++; textDesc.set!.call(this, value); },
    });

    for (let i = 1; i <= 10; i++) {
      hass = {
        ...hass,
        states: {
          ...hass.states,
          "sensor.unrelated": { entity_id: "sensor.unrelated", state: String(i) },
          "light.desk": { entity_id: "light.desk", state: i % 2 === 0 ? "on" : "off" },
        },
      };
      editor.hass = hass;
    }
    await Promise.resolve();
    const writesOnUnrelatedAndValueChanges = { mutations, bannerTextWrites };
    observer.disconnect();
    delete (bannerText as unknown as Record<string, unknown>).textContent;

    // An existing tracked entity disappearing triggers the warning immediately (now plural).
    const statesWithoutSwitch = { ...hass.states };
    delete statesWithoutSwitch["switch.desk"];
    hass = { ...hass, states: statesWithoutSwitch };
    editor.hass = hass;
    const afterDisappearEn = {
      bannerText: bannerText.textContent,
      controlMissing: controlRow.classList.contains("is-missing"),
    };

    // Switch dynamically to pt-BR (plural, then singular when one entity reappears).
    hass = { ...hass, language: "pt-BR", locale: { language: "pt-BR" } };
    editor.hass = hass;
    const ptPlural = {
      bannerText: bannerText.textContent,
      badgeText: stateBadge.textContent,
      badgeTitle: stateBadge.title,
      detailText: stateDetailHint.textContent,
    };

    hass = {
      ...hass,
      states: { ...hass.states, "switch.desk": { entity_id: "switch.desk", state: "off" } },
    };
    editor.hass = hass;
    const ptSingular = {
      bannerText: bannerText.textContent,
      controlMissing: controlRow.classList.contains("is-missing"),
    };

    // Remaining missing entity appears -> all warnings clear.
    hass = {
      ...hass,
      states: { ...hass.states, "sensor.temp_missing": { entity_id: "sensor.temp_missing", state: "21" } },
    };
    editor.hass = hass;
    const afterAllAppear = {
      bannerHidden: banner.hidden,
      rowMissing: stateRow.classList.contains("is-missing"),
      badgeHidden: stateBadge.hidden,
      detailHidden: stateDetailHint.hidden,
    };

    // Remove entity again, then clear hass to undefined -> warnings hide cleanly.
    const statesAgainMissing = { ...hass.states };
    delete statesAgainMissing["sensor.temp_missing"];
    editor.hass = { ...hass, states: statesAgainMissing };
    const beforeClearHass = !banner.hidden;
    editor.hass = undefined;
    const afterClearHass = {
      bannerHidden: banner.hidden,
      rowMissing: stateRow.classList.contains("is-missing"),
      badgeHidden: stateBadge.hidden,
      detailHidden: stateDetailHint.hidden,
    };

    editor.remove();
    return {
      withoutHassInitially, enSingle, writesOnUnrelatedAndValueChanges,
      afterDisappearEn, ptPlural, ptSingular, afterAllAppear, beforeClearHass, afterClearHass,
    };
  });

  assert.deepEqual(result.withoutHassInitially, {
    bannerHidden: true, rowMissing: false, badgeHidden: true, detailHidden: true,
  });
  assert.deepEqual(result.enSingle, {
    bannerHidden: false,
    bannerText: "Missing entity: sensor.temp_missing",
    badgeText: "Missing entity",
    badgeTitle: "Missing entity: sensor.temp_missing",
    detailText: "Missing entity: sensor.temp_missing",
  });
  assert.deepEqual(result.writesOnUnrelatedAndValueChanges, { mutations: 0, bannerTextWrites: 0 });
  assert.deepEqual(result.afterDisappearEn, {
    bannerText: "Missing entities: sensor.temp_missing, switch.desk",
    controlMissing: true,
  });
  assert.deepEqual(result.ptPlural, {
    bannerText: "Entidades inexistentes: sensor.temp_missing, switch.desk",
    badgeText: "Entidade inexistente",
    badgeTitle: "Entidade inexistente: sensor.temp_missing",
    detailText: "Entidade inexistente: sensor.temp_missing",
  });
  assert.deepEqual(result.ptSingular, {
    bannerText: "Entidade inexistente: sensor.temp_missing",
    controlMissing: false,
  });
  assert.deepEqual(result.afterAllAppear, {
    bannerHidden: true, rowMissing: false, badgeHidden: true, detailHidden: true,
  });
  assert.equal(result.beforeClearHass, true);
  assert.deepEqual(result.afterClearHass, {
    bannerHidden: true, rowMissing: false, badgeHidden: true, detailHidden: true,
  });
});

test("editor refreshes card-level missing warnings on rejected Content drafts and wraps row badges in narrow layouts", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "light.desk",
      icon_entity: "sensor.old_missing_icon",
      states: [
        {
          entity: "sensor.missing_and_hidden",
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
      ],
    });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot!;
    const contentForm = root.querySelector<FixtureElement>(".content")!;
    const interactionsForm = root.querySelector<FixtureElement>(".interactions")!;
    const bannerText = root.querySelector<HTMLElement>(".missing-warning-text")!;
    const configHint = root.querySelector<HTMLElement>(".config-hint")!;

    const initialBanner = bannerText.textContent;

    // Rejected Content edit (blank primary entity + changed icon_entity) updates warning without publishing.
    const invalidDraft = { ...contentForm.data, entity: "", icon_entity: "sensor.new_missing_icon" };
    contentForm.data = invalidDraft;
    contentForm.dispatchEvent(new CustomEvent("value-changed", { detail: { value: invalidDraft } }));
    const onRejected = {
      publishedCount: published.length,
      hintVisible: !configHint.hidden,
      bannerText: bannerText.textContent,
    };

    // Valid Interactions edit while Content draft is rejected preserves Content draft warnings and adds more_info_entity.
    interactionsForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...interactionsForm.data, more_info_entity: "sensor.missing_more" } },
    }));
    const afterInteraction = {
      publishedCount: published.length,
      bannerText: bannerText.textContent,
    };

    // Recover Content draft with existing entities -> only more_info_entity remains missing.
    const recoveredDraft = { ...invalidDraft, entity: "light.desk", icon_entity: "light.desk" };
    contentForm.data = recoveredDraft;
    contentForm.dispatchEvent(new CustomEvent("value-changed", { detail: { value: recoveredDraft } }));
    const afterRecovery = {
      publishedCount: published.length,
      hintHidden: configHint.hidden,
      bannerText: bannerText.textContent,
    };

    // Verify narrow-row badge wrapping in EN and pt-BR: badges stay within .feature-content and don't overlap edit button.
    root.querySelector<FixtureElement>(".states-panel")!.expanded = true;
    editor.style.width = "300px";
    for (const button of root.querySelectorAll<HTMLElement>(".state-entries ha-icon-button")) {
      button.style.display = "inline-block";
      button.style.width = "36px";
    }
    const measureRow = () => {
      const row = root.querySelector<HTMLElement>(".state-entries .feature")!;
      const contentRect = row.querySelector<HTMLElement>(".feature-content")!.getBoundingClientRect();
      const textRect = row.querySelector<HTMLElement>(".feature-text")!.getBoundingClientRect();
      const badgesRect = row.querySelector<HTMLElement>(".row-badges")!.getBoundingClientRect();
      const editRect = row.querySelector<HTMLElement>('[data-action="edit"]')!.getBoundingClientRect();
      const missingBadge = row.querySelector<HTMLElement>(".missing-badge")!;
      const hiddenBadge = row.querySelector<HTMLElement>(".hidden-badge")!;
      const missingRect = missingBadge.getBoundingClientRect();
      const hiddenRect = hiddenBadge.getBoundingClientRect();
      const badges = [missingRect, hiddenRect];
      return {
        bothVisible: !missingBadge.hidden && !hiddenBadge.hidden,
        textFits: [missingBadge, hiddenBadge].every((badge) => badge.scrollWidth <= badge.clientWidth),
        positiveWidths: textRect.width > 0 && badgesRect.width > 0 && badges.every((rect) => rect.width > 0),
        withinContent: [badgesRect, ...badges].every((rect) =>
          rect.left >= contentRect.left && rect.right <= contentRect.right),
        noOverlapText: badges.every((rect) => rect.left >= textRect.right),
        noOverlapEdit: [badgesRect, ...badges].every((rect) => rect.right <= editRect.left),
        wrapped: hiddenRect.top >= missingRect.bottom,
      };
    };
    const narrowEn = measureRow();
    editor.hass = window.makeHass({ language: "pt-BR" });
    const narrowPt = measureRow();

    editor.remove();
    return { initialBanner, onRejected, afterInteraction, afterRecovery, narrowEn, narrowPt };
  });

  assert.equal(result.initialBanner, "Missing entities: sensor.old_missing_icon, sensor.missing_and_hidden");
  assert.deepEqual(result.onRejected, {
    publishedCount: 0,
    hintVisible: true,
    bannerText: "Missing entities: sensor.new_missing_icon, sensor.missing_and_hidden",
  });
  assert.deepEqual(result.afterInteraction, {
    publishedCount: 1,
    bannerText: "Missing entities: sensor.new_missing_icon, sensor.missing_more, sensor.missing_and_hidden",
  });
  assert.deepEqual(result.afterRecovery, {
    publishedCount: 2,
    hintHidden: true,
    bannerText: "Missing entities: sensor.missing_more, sensor.missing_and_hidden",
  });
  const expectedRow = {
    bothVisible: true, textFits: true, positiveWidths: true, withinContent: true,
    noOverlapText: true, noOverlapEdit: true, wrapped: true,
  };
  assert.deepEqual(result.narrowEn, expectedRow);
  assert.deepEqual(result.narrowPt, expectedRow);
});

test("state colors update the value alone in place and work in preview", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    const entity = "light.desk";
    let hass = window.makeHass();
    card.setConfig({ entity, states: [
      { entity, label: "Light", color_rules: [{ eq: "off", color: "#f00" }] },
      { entity, attribute: "level", color: "primary", color_rules: [{ between: [1, 2], color: "info" }, { gte: 5, color: "#abcdef" }] },
    ] });
    card.hass = hass;
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const displays = () => Array.from(tile.renderRoot.querySelectorAll("state-display"));
    const first = displays();
    const colors = () => displays().map((el) => el.style.color);
    const initial = colors();
    const writes = tile.hassWrites;
    hass = { ...hass, states: { ...hass.states, "sensor.other": { entity_id: "sensor.other", state: "1" } } };
    card.hass = hass;
    const skipped = writes === tile.hassWrites;
    card.preview = true;
    card.hass = { ...hass, states: { ...hass.states, [entity]: { entity_id: entity, state: "on", attributes: { level: 5 } } } };
    const line = tile.renderRoot.querySelector<HTMLElement>('[slot="secondary"]')!;
    const next = colors();
    const retained = tile.inert && tile.isConnected && first.every((item, i) => displays()[i] === item);
    card.setConfig({ entity, states: [{ entity, color: "warning" }] });
    const single = card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!.renderRoot
      .querySelector("state-display")?.style.color;
    card.remove();
    return { initial, next, skipped, retained, lineColor: line.style.color, single };
  });
  assert.equal(result.initial[0], "rgb(255, 0, 0)");
  assert.match(result.initial[1]!, /--primary-color/);
  assert.deepEqual(result.next, ["", "rgb(171, 205, 239)"]);
  assert.ok(result.retained && result.skipped);
  assert.equal(result.lineColor, "");
  assert.match(result.single!, /--warning-color/);
});

test("color rules are lazy, localized, ordered and isolated from invalid drafts", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass();
    editor.setConfig({ entity: "light.desk", states: [{ entity: "sensor.progress" }] });
    const saved: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      saved.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;
    root.querySelector<HTMLElement>(".state-entries .edit-icon")!.click();
    const panel = root.querySelector<FixtureElement>(".state-colors")!;
    const lazy = !panel.querySelector("input");
    panel.shadowRoot.querySelector("button")!.click();
    const edit = (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event("input"));
    };
    const rows = () => panel.querySelectorAll<HTMLElement>(".color-rule");
    const click = (selector: string) => panel.querySelector<HTMLElement>(selector)!.click();
    edit(panel.querySelector("input")!, "success");
    click(".add-rule");
    edit(rows()[0]!.querySelector("input")!, "off");
    const select = panel.querySelector("select")!;
    select.value = "between";
    select.dispatchEvent(new Event("change"));
    const fields = rows()[0]!.querySelectorAll("input");
    edit(fields[0]!, "10");
    edit(fields[1]!, "20");
    const held = saved.length === 1;
    edit(fields[2]!, "#abc");
    click(".duplicate-rule");
    edit(rows()[1]!.querySelector(".color-input")!, "error");
    rows()[1]!.querySelector("button")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp" }));
    const rules = saved.at(-1)?.states?.[0]?.color_rules;
    panel.querySelector("ha-sortable")!.dispatchEvent(new CustomEvent("item-moved", { detail: { oldIndex: 0, newIndex: 1 } }));
    await Promise.resolve();
    const dragged = saved.at(-1)?.states?.[0]?.color_rules?.[0]?.color;
    editor.hass = window.makeHass({ language: "pt-BR" });
    const title = panel.querySelector("h3")!.textContent;
    click(".remove-rule");
    click(".remove-rule");
    edit(panel.querySelector("input")!, "");
    editor.remove();
    return { lazy, held, title, rules, dragged, cleared: saved.at(-1)?.states?.[0] };
  });
  assert.deepEqual(result, {
    lazy: true, held: true, title: "Cores do estado",
    rules: [{ between: [10, 20], color: "error" }, { between: [10, 20], color: "#abc" }],
    dragged: "#abc", cleared: { entity: "sensor.progress" },
  });
});

test("editing numeric equality rules preserves their type across invalid drafts and language changes", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass();
    editor.setConfig({ entity: "light.desk", states: [{ entity: "sensor.progress", color_rules: [
      { eq: 10, color: "red" }, { ne: 10, color: "blue" },
      { eq: "010", color: "green" }, { ne: "010", color: "amber" },
    ] }] });
    const saved: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      saved.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot;
    root.querySelector<HTMLElement>(".state-entries .edit-icon")!.click();
    const panel = root.querySelector<FixtureElement>(".state-colors")!;
    panel.shadowRoot.querySelector("button")!.click();
    const field = (index: number, selector = "input") =>
      window.requireFixture(panel.querySelectorAll(".color-rule")[index]?.querySelector<HTMLInputElement>(selector), "rule input");
    const edit = (index: number, value: string, selector?: string) => {
      const input = field(index, selector);
      input.value = value;
      input.dispatchEvent(new Event("input"));
    };
    edit(0, "");
    editor.hass = window.makeHass({ language: "pt-BR" });
    const blank = field(0).value;
    edit(0, "20px");
    editor.hass = window.makeHass();
    const invalid = field(0).value;
    const held = saved.length;
    edit(0, "020");
    edit(1, "");
    editor.hass = window.makeHass({ language: "pt-BR" });
    edit(1, "2e1");
    edit(2, "020");
    edit(3, "020");
    panel.querySelector<HTMLElement>(".add-rule")!.click();
    edit(4, "020");
    edit(4, "grey", ".color-input");
    editor.remove();
    return { blank, invalid, held, rules: saved.at(-1)?.states?.[0]?.color_rules };
  });
  assert.deepEqual(result, { blank: "", invalid: "20px", held: 0, rules: [
    { eq: 20, color: "red" }, { ne: 20, color: "blue" },
    { eq: "020", color: "green" }, { ne: "020", color: "amber" }, { eq: "020", color: "grey" },
  ] });
});

test("color conditions share native observers and external changes only update affected colors", async () => {
  const result = await page.evaluate(async () => {
    let enabled = true;
    let evaluations = 0;
    const hook = window.installNativeVisibility(([rule], hass, implicit) => {
      evaluations++;
      return enabled && hass.states[String(rule.entity ?? implicit)]?.state === rule.state;
    });
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    let hass = window.makeHass();
    const gate = "lock.desk";
    const entity = "switch.desk";
    const conditions = [{ condition: "state", entity: gate, state: "locked" }];
    const implicit = [{ condition: "state", state: "off" }];
    const shared = { conditions: implicit, color: "#0f0" } as const;
    card.hass = hass;
    card.setConfig({
      entity: "button.start",
      states: [
        { entity, color_rules: [{ conditions, color: "#f00" }, shared] },
        { entity: "light.desk", color_rules: [shared], visibility: implicit },
        { entity, visibility: implicit },
      ],
      controls: [{ entity, type: "toggle", visibility: implicit }],
    });
    document.body.append(card);
    await customElements.whenDefined("multi-entity-tile-renderer");
    const tile = () => card.shadowRoot.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const original = tile();
    const widget = original.renderRoot.querySelector("multi-entity-tile-feature");
    const display = original.renderRoot.querySelector("state-display")!;
    const color = () => display.style.color;
    const initial = [hook.listenerCount, color()];
    const writes = original.hassWrites;
    evaluations = 0;
    const update = (entity_id: string, state: string) => {
      hass = { ...hass, states: { ...hass.states, [entity_id]: { entity_id, state } } };
      card.hass = hass;
    };
    for (let i = 0; i < 1000; i++) update("sensor.other", String(i));
    const skipped = evaluations === 0 && writes === original.hassWrites;
    update(gate, "unlocked");
    const changed = [evaluations, color(), original.hassWrites === writes];
    card.preview = true;
    enabled = false;
    hook.notify();
    await Promise.resolve();
    const external = color();
    enabled = true;
    hook.notify();
    await Promise.resolve();
    const retained = original === tile() && display === tile().renderRoot.querySelector("state-display") &&
      !!widget && widget === tile().renderRoot.querySelector("multi-entity-tile-feature");
    const restored = color();
    card.remove();
    const detached = hook.listenerCount;
    document.body.append(card);
    const reconnected = hook.listenerCount;
    card.setConfig({ entity });
    return { initial, skipped, changed, external, restored, retained, detached, reconnected, cleared: hook.listenerCount };
  });
  assert.deepEqual(result, {
    initial: [3, "rgb(255, 0, 0)"], skipped: true, changed: [1, "rgb(0, 255, 0)", true],
    external: "", restored: "rgb(0, 255, 0)", retained: true, detached: 0, reconnected: 3, cleared: 0,
  });
});

test("fallback skips indeterminate colors and restores current conditions after visibility changes", async () => {
  const pageErrors: string[] = [];
  const onPageError = (error: Error) => pageErrors.push(error.message);
  page.on("pageerror", onPageError);
  try {
    const result = await page.evaluate(async () => {
      const card = document.createElement("multi-entity-tile") as FixtureElement;
      const entity = "switch.desk";
      const hass = window.makeHass();
      const gate = [{ condition: "state", entity: "lock.desk", state: "locked" }];
      card.setConfig({ entity, states: [{ entity, visibility: gate, color_rules: [
        { conditions: [{ condition: "not", conditions: [{ condition: "template" }] }], color: "#f00" },
        { conditions: gate, color: "#0f0" }, { eq: "off", color: "#00f" },
      ] }] });
      card.hass = hass;
      document.body.append(card);
      await customElements.whenDefined("multi-entity-tile-renderer");
      const color = () => card.shadowRoot.querySelector("multi-entity-tile-renderer")!.renderRoot.querySelector("state-display")?.style.color ?? "hidden";
      const first = color();
      card.hass = { ...hass, states: { ...hass.states, "lock.desk": { entity_id: "lock.desk", state: "unlocked" } } };
      const hidden = color();
      card.preview = true;
      const preview = color();
      card.preview = false;
      card.hass = hass;
      const restored = color();
      card.setConfig({
        entity,
        states: [{ entity: "sensor.missing", color: "#00f", color_rules: [{ conditions: gate, color: "#f00" }] }],
      });
      const missingSlot = () => card.shadowRoot.querySelector("multi-entity-tile-renderer")!.renderRoot.querySelector<HTMLElement>(".state-value");
      const missingDisplays = () => card.shadowRoot.querySelector("multi-entity-tile-renderer")!.renderRoot.querySelectorAll("state-display").length;
      const missingDefault = [missingDisplays(), missingSlot()?.style.color];
      // Entity appears -> state-display mounts and applies matching condition color.
      card.hass = { ...hass, states: { ...hass.states, "sensor.missing": { entity_id: "sensor.missing", state: "ok" } } };
      const appeared = [missingDisplays(), color(), missingSlot()?.style.color];
      // Entity disappears -> state-display detaches cleanly without throwing and restores default color on placeholder.
      card.hass = hass;
      const disappeared = [missingDisplays(), missingSlot()?.style.color];
      return { first, hidden, preview, restored, missingDefault, appeared, disappeared };
    });
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(result, {
      first: "rgb(0, 255, 0)",
      hidden: "hidden",
      preview: "rgb(0, 0, 255)",
      restored: "rgb(0, 255, 0)",
      missingDefault: [0, "rgb(0, 0, 255)"],
      appeared: [1, "rgb(255, 0, 0)", ""],
      disappeared: [0, "rgb(0, 0, 255)"],
    });
  } finally {
    page.off("pageerror", onPageError);
  }
});

test("state colors editor manages HA condition rules, active indicator, missing warnings and cleanup", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    let hass = window.makeHass({ language: "en" });
    const entity = "light.desk";
    const gate = "sensor.absent_gate";
    const initialCond = { condition: "state", entity: gate, state: "open" };
    editor.hass = hass;
    editor.setConfig({
      entity,
      states: [{
        entity,
        color_rules: [
          { color: "green", eq: "on" },
          { color: "red", conditions: [initialCond] },
          { color: "blue", eq: "off" },
        ],
      }],
    });
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(structuredClone(detail.config));
      editor.setConfig(structuredClone(detail.config));
    });
    const root = editor.shadowRoot!;
    const missingText = () => root.querySelector<HTMLElement>(".missing-warning-text")!.textContent;
    const rowMissing = () => root.querySelector<HTMLElement>(".state-entries .feature")!.classList.contains("is-missing");
    const initialMissing = { banner: missingText(), row: rowMissing() };

    const openState = () => root.querySelector<FixtureElement>('.state-entries [data-action="edit"]')!.click();
    openState();
    const detailMissing = root.querySelector<HTMLElement>(".state-detail .missing-hint")!.textContent;
    const colorsPanel = root.querySelector<FixtureElement>(".state-colors")!;
    colorsPanel.shadowRoot!.querySelector<HTMLButtonElement>("button")!.click();
    await new Promise((resolve) => setTimeout(resolve, 10));

    const activeMask = () => Array.from(
      root.querySelectorAll<HTMLElement>(".active-rule"),
      (badge) => (badge.hidden ? "0" : "1"),
    ).join("");
    const activeLabelsEn = [...root.querySelectorAll<HTMLElement>(".active-rule")].map((el) => el.textContent);
    const initialActive = activeMask();
    const picker = () => root.querySelector<FixtureElement>(".color-conditions hui-card-visibility-editor");
    const pickerEntity = picker()?.entityId;

    const update = (deskState: string, gateState: string) => {
      hass = {
        ...hass,
        states: {
          ...hass.states,
          [entity]: { entity_id: entity, state: deskState },
          [gate]: { entity_id: gate, state: gateState },
        },
      };
      editor.hass = hass;
    };
    update("on", "open");
    const activeFirst = activeMask();
    update("off", "open");
    const activeCondition = activeMask();
    const missingCleared = root.querySelector<HTMLElement>(".missing-warning")!.hidden;

    // Edit condition rule through hui-card-visibility-editor and verify saved config.
    const editedCond = { condition: "state", entity: gate, state: "closed" };
    picker()!.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { visibility: [editedCond] } } }));
    const savedEditedCond = published.at(-1)?.states?.[0]?.color_rules?.[1];
    const activeAfterCondEdit = activeMask();

    // Closing detail view releases color observers; reopening restores current hass & active rule.
    root.querySelector<FixtureElement>(".back-button")!.click();
    const observersWhileClosed = root.querySelectorAll("multi-entity-tile-visibility").length;
    update("off", "closed");
    openState();
    const afterReopen = {
      active: activeMask(),
      pickerHassCurrent: picker()?.hass === hass,
    };

    // Disconnecting and reconnecting preserves active state tracking.
    editor.remove();
    const observersDetached = root.querySelectorAll("multi-entity-tile-visibility").length;
    document.body.append(editor);
    const activeReconnected = activeMask();
    update("off", "open");
    const activeAfterReconnectUpdate = activeMask();

    // Switch third rule operator to "conditions" and localize to pt-BR.
    const thirdSelect = root.querySelectorAll<HTMLSelectElement>(".color-rule select")[2]!;
    thirdSelect.value = "conditions";
    thirdSelect.dispatchEvent(new Event("change"));
    await new Promise((resolve) => setTimeout(resolve, 10));
    const conditionPickersAfterSwitch = root.querySelectorAll(".color-conditions hui-card-visibility-editor").length;

    editor.hass = { ...hass, language: "pt-BR", locale: { language: "pt-BR" } };
    const ptLabels = {
      option: root.querySelector<HTMLOptionElement>('.color-rule select option[value="conditions"]')?.textContent,
      active: root.querySelector<HTMLElement>(".active-rule")?.textContent,
    };

    // Collapsing State colors panel clears rendered rule DOM and releases color observers.
    colorsPanel.shadowRoot!.querySelector<HTMLButtonElement>("button")!.click();
    const afterCollapse = {
      bodyChildren: colorsPanel.querySelector(".panel-content")!.childElementCount,
      observers: root.querySelectorAll("multi-entity-tile-visibility").length,
    };

    editor.remove();
    return {
      initialMissing, detailMissing, activeLabelsEn, initialActive, pickerEntity,
      activeFirst, activeCondition, missingCleared, savedEditedCond, activeAfterCondEdit,
      observersWhileClosed, afterReopen, observersDetached, activeReconnected,
      activeAfterReconnectUpdate, conditionPickersAfterSwitch, ptLabels, afterCollapse,
    };
  });

  assert.deepEqual(result.initialMissing, { banner: "Missing entity: sensor.absent_gate", row: true });
  assert.equal(result.detailMissing, "Missing entity: sensor.absent_gate");
  assert.deepEqual(result.activeLabelsEn, ["Active rule", "Active rule", "Active rule"]);
  assert.equal(result.initialActive, "001");
  assert.equal(result.pickerEntity, "light.desk");
  assert.equal(result.activeFirst, "100");
  assert.equal(result.activeCondition, "010");
  assert.equal(result.missingCleared, true);
  assert.deepEqual(result.savedEditedCond, {
    color: "red",
    conditions: [{ condition: "state", entity: "sensor.absent_gate", state: "closed" }],
  });
  assert.equal(result.activeAfterCondEdit, "001");
  assert.equal(result.observersWhileClosed, 0);
  assert.deepEqual(result.afterReopen, { active: "010", pickerHassCurrent: true });
  assert.equal(result.observersDetached, 0);
  assert.equal(result.activeReconnected, "010");
  assert.equal(result.activeAfterReconnectUpdate, "001");
  assert.equal(result.conditionPickersAfterSwitch, 2);
  assert.deepEqual(result.ptLabels, { option: "Condições do Home Assistant", active: "Regra ativa" });
  assert.deepEqual(result.afterCollapse, { bodyChildren: 0, observers: 0 });
});

test("visibility editor loader retries after transient helper failure and loads hui-card-visibility-editor lazily", async () => {
  const isolated = await browser.newPage();
  if (coverage) await isolated.coverage.startJSCoverage({ resetOnNavigation: false });
  try {
    await isolated.addScriptTag({ path: fixture });
    await isolated.evaluate(() => {
      const realGet = customElements.get.bind(customElements);
      let visibilityReady = false;
      let conditionalDefined = false;
      (window as unknown as { __setCondDefined(v: boolean): void }).__setCondDefined = (next) => { conditionalDefined = next; };
      const origGet = customElements.get.bind(customElements);
      const origWhenDefined = customElements.whenDefined.bind(customElements);
      customElements.get = ((name: string) => {
        if (name === "hui-card-visibility-editor" && !visibilityReady) return undefined;
        if (name === "hui-conditional-card") {
          if (!conditionalDefined) return undefined;
          return {
            async getConfigElement() {
              visibilityReady = true;
              return document.createElement("div");
            },
          } as unknown as CustomElementConstructor;
        }
        return origGet(name);
      }) as typeof customElements.get;
      customElements.whenDefined = ((name: string) => {
        if (name === "hui-conditional-card") return Promise.resolve(realGet("hui-tile-card")!);
        return origWhenDefined(name);
      }) as typeof customElements.whenDefined;
      (window as unknown as { loadCardHelpers?: unknown }).loadCardHelpers = undefined;
    });
    await isolated.addScriptTag({ path: modulePath });
    const result = await isolated.evaluate(async () => {
      const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
      document.body.append(editor);
      editor.hass = window.makeHass({ language: "en" });
      editor.setConfig({
        entity: "light.desk",
        states: [{
          entity: "light.desk",
          color_rules: [{ color: "red", conditions: [{ condition: "state", state: "on" }] }],
        }],
      });
      const root = editor.shadowRoot!;
      root.querySelector<FixtureElement>('.state-entries [data-action="edit"]')!.click();
      const colorsPanel = root.querySelector<FixtureElement>(".state-colors")!;
      const toggle = () => colorsPanel.shadowRoot!.querySelector<HTMLButtonElement>("button")!.click();

      // 1. Missing loadCardHelpers -> shows load error and does not poison the cached loader.
      toggle();
      await new Promise((resolve) => setTimeout(resolve, 10));
      const firstError = root.querySelector<HTMLElement>(".color-conditions")?.textContent;

      // Collapse panel, then simulate throwing loadCardHelpers -> still recovers cleanly.
      toggle();
      window.loadCardHelpers = async () => { throw new Error("temporary network failure"); };
      toggle();
      await new Promise((resolve) => setTimeout(resolve, 10));
      const secondError = root.querySelector<HTMLElement>(".color-conditions")?.textContent;

      // Collapse panel, then provide working loadCardHelpers -> loads hui-card-visibility-editor lazily.
      toggle();
      window.loadCardHelpers = async () => ({
        createCardElement() {
          (window as unknown as { __setCondDefined(v: boolean): void }).__setCondDefined(true);
          return document.createElement("div");
        },
      });
      toggle();
      await new Promise((resolve) => setTimeout(resolve, 10));
      const pickerLoaded = Boolean(root.querySelector(".color-conditions hui-card-visibility-editor"));
      editor.remove();
      return { firstError, secondError, pickerLoaded };
    });
    assert.match(result.firstError!, /visibility editor/i);
    assert.match(result.secondError!, /visibility editor/i);
    assert.equal(result.pickerLoaded, true);
  } finally {
    if (coverage) coverage.addEntries(await isolated.coverage.stopJSCoverage());
    await isolated.close();
  }
});

test("configurable feature columns govern layout, grid sizing, and stylesheets across inline, bottom, and vertical modes", async () => {
  const result = await page.evaluate(async () => {
    const control = { type: "native", entity: "button.start", features: [{ type: "button" }] };
    const hass = window.makeHass();

    const inspect = async (config: Record<string, unknown>) => {
      const card = document.createElement("multi-entity-tile") as FixtureElement;
      card.setConfig(config);
      const preMountGrid = card.getGridOptions();
      card.hass = hass;
      await new Promise((resolve) => setTimeout(resolve, 0));
      const renderer = card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
      const features = renderer.renderRoot.querySelector<FixtureElement>("hui-card-features")!;
      const layout = renderer._featureLayout(renderer._config);
      const mountedGrid = card.getGridOptions();
      const strippedConfig = { ...renderer._config };
      delete strippedConfig.features_columns;
      const strippedLayout = renderer._featureLayout(strippedConfig);
      return {
        preMountGrid,
        mountedGrid,
        columns: layout.columns,
        inlineCount: layout.inline.length,
        belowCount: layout.below.length,
        strippedColumns: strippedLayout.columns,
        gridTemplateColumns: features.style.gridTemplateColumns,
      };
    };

    const inlineAuto = await inspect({ entity: "sensor.progress", controls: Array(5).fill(control) });
    const inline1 = await inspect({ entity: "sensor.progress", features_columns: 1, controls: Array(5).fill(control) });
    const inline2 = await inspect({ entity: "sensor.progress", features_columns: 2, controls: Array(5).fill(control) });
    const inline3 = await inspect({ entity: "sensor.progress", features_columns: 3, controls: Array(5).fill(control) });
    const inline4 = await inspect({ entity: "sensor.progress", features_columns: 4, controls: Array(5).fill(control) });
    const inlineOnlyOne = await inspect({ entity: "sensor.progress", features_columns: 4, controls: [control] });

    const bottomAuto = await inspect({ entity: "sensor.progress", features_position: "bottom", controls: Array(4).fill(control) });
    const bottom2 = await inspect({ entity: "sensor.progress", features_position: "bottom", features_columns: 2, controls: Array(4).fill(control) });
    const bottom3 = await inspect({ entity: "sensor.progress", features_position: "bottom", features_columns: 3, controls: Array(4).fill(control) });
    const bottom4 = await inspect({ entity: "sensor.progress", features_position: "bottom", features_columns: 4, controls: Array(4).fill(control) });
    const bottomShrink = await inspect({ entity: "sensor.progress", features_position: "bottom", features_columns: 4, controls: Array(2).fill(control) });

    const verticalAuto = await inspect({ entity: "sensor.progress", vertical: true, features_position: "inline", controls: Array(4).fill(control) });
    const vertical2 = await inspect({ entity: "sensor.progress", vertical: true, features_position: "inline", features_columns: 2, controls: Array(4).fill(control) });
    const vertical4 = await inspect({ entity: "sensor.progress", vertical: true, features_columns: 4, controls: Array(4).fill(control) });

    // Four-column stylesheet does not write redundantly on subsequent renders.
    const stableCard = document.createElement("multi-entity-tile") as FixtureElement;
    stableCard.setConfig({ entity: "sensor.progress", features_position: "bottom", features_columns: 4, controls: Array(4).fill(control) });
    stableCard.hass = hass;
    await new Promise((resolve) => setTimeout(resolve, 0));
    const stableRenderer = stableCard.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
    const stableFeatures = stableRenderer.renderRoot.querySelector<FixtureElement>("hui-card-features")!;
    let writes = 0;
    Object.defineProperty(stableFeatures, "style", {
      value: new Proxy(stableFeatures.style, {
        get(style, key) {
          const value = Reflect.get(style, key);
          return typeof value === "function" ? value.bind(style) : value;
        },
        set(style, key, value) {
          if (key === "gridTemplateColumns") writes++;
          return Reflect.set(style, key, value);
        },
      }),
    });
    stableRenderer.updated();

    // Invalid features_columns rejected in EN and pt-BR.
    const invalidErrors: Record<string, string> = {};
    for (const language of ["en", "pt-BR"] as const) {
      const bad = document.createElement("multi-entity-tile") as FixtureElement;
      bad.hass = window.makeHass({ language });
      try {
        bad.setConfig({ entity: "sensor.progress", features_columns: 5 });
      } catch (error) {
        invalidErrors[language] = error instanceof Error ? error.message : String(error);
      }
    }

    return {
      inlineAuto, inline1, inline2, inline3, inline4, inlineOnlyOne,
      bottomAuto, bottom2, bottom3, bottom4, bottomShrink,
      verticalAuto, vertical2, vertical4,
      writes, invalidErrors,
    };
  });

  // Pre-mount fallback matches mounted grid options across every layout.
  for (const entry of [
    result.inlineAuto, result.inline1, result.inline2, result.inline3, result.inline4, result.inlineOnlyOne,
    result.bottomAuto, result.bottom2, result.bottom3, result.bottom4, result.bottomShrink,
    result.verticalAuto, result.vertical2, result.vertical4,
  ]) {
    assert.deepEqual(entry.preMountGrid, entry.mountedGrid);
    assert.equal(entry.strippedColumns, entry.columns);
  }

  assert.equal(result.inlineAuto.columns, 3);
  assert.equal(result.inlineAuto.mountedGrid.rows, 3);
  assert.equal(result.inlineAuto.mountedGrid.min_columns, 12);
  assert.equal(result.inlineAuto.gridTemplateColumns, "repeat(3, minmax(0px, 1fr))");

  assert.equal(result.inline1.columns, 1);
  assert.equal(result.inline1.mountedGrid.rows, 5);
  assert.equal(result.inline1.gridTemplateColumns, "");

  assert.equal(result.inline2.columns, 2);
  assert.equal(result.inline2.mountedGrid.rows, 3);
  assert.equal(result.inline2.gridTemplateColumns, "");

  assert.equal(result.inline3.columns, 3);
  assert.equal(result.inline3.mountedGrid.rows, 3);
  assert.equal(result.inline3.gridTemplateColumns, "repeat(3, minmax(0px, 1fr))");

  assert.equal(result.inline4.columns, 4);
  assert.equal(result.inline4.mountedGrid.rows, 2);
  assert.equal(result.inline4.gridTemplateColumns, "repeat(4, minmax(0px, 1fr))");

  assert.equal(result.inlineOnlyOne.belowCount, 0);
  assert.equal(result.inlineOnlyOne.inlineCount, 1);
  assert.equal(result.inlineOnlyOne.mountedGrid.rows, 1);
  assert.equal(result.inlineOnlyOne.gridTemplateColumns, "");

  assert.equal(result.bottomAuto.columns, 1);
  assert.equal(result.bottomAuto.mountedGrid.rows, 5);
  assert.equal(result.bottomAuto.mountedGrid.min_columns, 6);
  assert.equal(result.bottomAuto.gridTemplateColumns, "");

  assert.equal(result.bottom2.columns, 2);
  assert.equal(result.bottom2.mountedGrid.rows, 3);
  assert.equal(result.bottom2.gridTemplateColumns, "");

  assert.equal(result.bottom3.columns, 3);
  assert.equal(result.bottom3.mountedGrid.rows, 3);
  assert.equal(result.bottom3.gridTemplateColumns, "repeat(3, minmax(0px, 1fr))");

  assert.equal(result.bottom4.columns, 4);
  assert.equal(result.bottom4.mountedGrid.rows, 2);
  assert.equal(result.bottom4.gridTemplateColumns, "repeat(4, minmax(0px, 1fr))");

  assert.equal(result.bottomShrink.columns, 2);
  assert.equal(result.bottomShrink.mountedGrid.rows, 2);
  assert.equal(result.bottomShrink.gridTemplateColumns, "");

  assert.equal(result.verticalAuto.columns, 1);
  assert.equal(result.verticalAuto.mountedGrid.rows, 6);
  assert.equal(result.verticalAuto.mountedGrid.min_columns, 3);
  assert.equal(result.verticalAuto.gridTemplateColumns, "");

  assert.equal(result.vertical2.columns, 2);
  assert.equal(result.vertical2.mountedGrid.rows, 4);
  assert.equal(result.vertical2.mountedGrid.min_columns, 3);
  assert.equal(result.vertical2.gridTemplateColumns, "");

  assert.equal(result.vertical4.columns, 4);
  assert.equal(result.vertical4.mountedGrid.rows, 3);
  assert.equal(result.vertical4.mountedGrid.min_columns, 3);
  assert.equal(result.vertical4.gridTemplateColumns, "repeat(4, minmax(0px, 1fr))");

  assert.equal(result.writes, 0);
  assert.match(result.invalidErrors.en!, /1 to 4.*features_columns/);
  assert.match(result.invalidErrors["pt-BR"]!, /1 a 4.*features_columns/);
});

test("visibility changes dynamically shrink or expand configured feature columns and notify grid height changes", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile") as FixtureElement;
    card.setConfig({
      entity: "sensor.progress",
      features_position: "bottom",
      features_columns: 3,
      controls: [
        { type: "native", entity: "button.start", features: [{ type: "button" }] },
        {
          type: "native", entity: "switch.desk", features: [{ type: "toggle" }],
          visibility: [{ condition: "state", entity_id: "switch.desk", state: "on" }],
        },
        {
          type: "native", entity: "light.desk", features: [{ type: "toggle" }],
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
        {
          type: "native", entity: "lock.desk", features: [{ type: "lock-commands" }],
          visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
        },
      ],
    });
    const hass = window.makeHass();
    card.hass = hass;
    await new Promise((resolve) => setTimeout(resolve, 0));

    let updates = 0;
    card.addEventListener("card-updated", () => { updates++; });

    const snapshot = () => {
      const renderer = card.shadowRoot!.querySelector<FixtureElement>("multi-entity-tile-renderer")!;
      const features = renderer.renderRoot.querySelector<FixtureElement>("hui-card-features")!;
      return {
        columns: renderer._featureLayout(renderer._config).columns,
        rows: card.getGridOptions().rows,
        gridTemplateColumns: features.style.gridTemplateColumns,
        updates,
      };
    };

    const oneVisible = snapshot();
    card.hass = { ...hass, states: { ...hass.states, "switch.desk": { entity_id: "switch.desk", state: "on" } } };
    const twoVisible = snapshot();
    card.hass = {
      ...hass,
      states: {
        ...hass.states,
        "switch.desk": { entity_id: "switch.desk", state: "on" },
        "lock.desk": { entity_id: "lock.desk", state: "unlocked" },
      },
    };
    const fourVisible = snapshot();
    card.hass = hass;
    const backToOne = snapshot();
    return { oneVisible, twoVisible, fourVisible, backToOne };
  });

  assert.deepEqual(result.oneVisible, { columns: 1, rows: 2, gridTemplateColumns: "", updates: 0 });
  assert.deepEqual(result.twoVisible, { columns: 2, rows: 2, gridTemplateColumns: "", updates: 0 });
  assert.deepEqual(result.fourVisible, { columns: 3, rows: 3, gridTemplateColumns: "repeat(3, minmax(0px, 1fr))", updates: 1 });
  assert.deepEqual(result.backToOne, { columns: 1, rows: 2, gridTemplateColumns: "", updates: 2 });
});

test("visual editor manages features_columns across horizontal and vertical modes, preserves drafts, and localizes dynamically", async () => {
  const result = await page.evaluate(async () => {
    const Card = customElements.get("multi-entity-tile") as FixtureConstructor;
    const editor = await Card.getConfigElement();
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "sensor.progress",
      controls: [
        { type: "native", entity: "button.start", features: [{ type: "button" }] },
        { type: "native", entity: "switch.desk", features: [{ type: "toggle" }] },
      ],
    });
    const root = editor.shadowRoot!;
    const picker = root.querySelector<FixtureElement>(".features-form")!;
    const content = root.querySelector<FixtureElement>(".content")!;
    const hint = root.querySelector<FixtureElement>(".config-hint")!;
    const published: CardConfig[] = [];
    editor.addEventListener("config-changed", ({ detail }) => {
      published.push(detail.config);
      editor.setConfig(structuredClone(detail.config));
    });
    const change = (form: FixtureElement, value: Record<string, unknown>) =>
      form.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));

    const columnsFieldEn = window.requireFixture(picker.schema[1], "columns field");
    const enMeta = {
      name: columnsFieldEn.name,
      mode: columnsFieldEn.selector.select.mode,
      options: columnsFieldEn.selector.select.options.map(({ value, label }) => ({ value, label })),
      label: picker.computeLabel({ name: "features_columns" }),
      helper: picker.computeHelper({ name: "features_columns" }),
      positionHelperHorizontal: picker.computeHelper({ name: "features_position" }),
      unknownLabel: picker.computeLabel({ name: "unknown" }),
      unknownHelper: picker.computeHelper({ name: "unknown" }),
      initialValue: picker.data.features_columns,
    };

    // Unchanged or invalid values do not publish.
    change(picker, { features_position: "inline", features_columns: "auto" });
    change(picker, { features_position: "inline", features_columns: "5" });
    const countAfterNoop = published.length;

    // Select 3 columns in horizontal/inline mode.
    change(picker, { features_position: "inline", features_columns: "3" });
    const afterSet3 = { value: picker.data.features_columns, config: published.at(-1) };

    // Content edit omitting features_columns preserves it; switching to vertical keeps saved inline position.
    const contentValue = { ...content.data };
    delete contentValue.features_position;
    delete contentValue.features_columns;
    change(content, { ...contentValue, content_layout: "vertical" });
    const afterVertical = published.at(-1);

    // Editing features_columns in vertical mode works and preserves saved features_position: "inline" even when form sends "bottom".
    editor.setConfig({
      entity: "sensor.progress",
      vertical: true,
      features_position: "inline",
      features_columns: 3,
      controls: [{ type: "native", entity: "button.start", features: [{ type: "button" }] }],
    });
    change(picker, { features_position: "bottom", features_columns: "2" });
    const afterVerticalColumns2 = published.at(-1);
    const positionHelperVerticalEn = picker.computeHelper({ name: "features_position" });

    // Invalid Content draft stays preserved when editing features_columns.
    change(content, { ...content.data, entity: "" });
    const hintVisibleBefore = !hint.hidden;
    change(picker, { features_position: "bottom", features_columns: "4" });
    const afterDraftColumns4 = {
      hintStillVisible: !hint.hidden,
      draftEntity: content.data.entity,
      config: published.at(-1),
    };

    // Resetting to Automatic ("auto", "", or undefined) deletes features_columns from YAML.
    change(picker, { features_columns: "auto" });
    const afterAuto = published.at(-1);
    change(picker, { features_columns: "2" });
    change(picker, { features_columns: "" });
    const afterEmpty = published.at(-1);
    change(picker, { features_columns: "2" });
    change(picker, { features_columns: undefined });
    const afterUndefined = published.at(-1);

    // Dynamic localization to pt-BR refreshes label, helper, and Automatic option.
    editor.hass = window.makeHass({ language: "pt-BR" });
    const columnsFieldPt = window.requireFixture(picker.schema[1], "pt columns field");
    const ptMeta = {
      label: picker.computeLabel({ name: "features_columns" }),
      helper: picker.computeHelper({ name: "features_columns" }),
      positionHelperVertical: picker.computeHelper({ name: "features_position" }),
      autoLabel: columnsFieldPt.selector.select.options[0]?.label,
    };

    // Form stays visible when only features_columns is configured, and hides once reset to Automatic.
    editor.setConfig({ entity: "sensor.progress", features_columns: 2 });
    const visibleWithOnlyColumns = !picker.hidden;
    change(picker, { features_columns: "auto" });
    const hiddenAfterReset = picker.hidden;

    return {
      enMeta, ptMeta, countAfterNoop, afterSet3, afterVertical,
      afterVerticalColumns2, positionHelperVerticalEn, hintVisibleBefore, afterDraftColumns4,
      afterAuto, afterEmpty, afterUndefined,
      visibleWithOnlyColumns, hiddenAfterReset,
    };
  });

  assert.equal(result.enMeta.name, "features_columns");
  assert.equal(result.enMeta.mode, "dropdown");
  assert.deepEqual(result.enMeta.options, [
    { value: "auto", label: "Automatic" },
    { value: "1", label: "1" },
    { value: "2", label: "2" },
    { value: "3", label: "3" },
    { value: "4", label: "4" },
  ]);
  assert.equal(result.enMeta.label, "Control columns");
  assert.match(result.enMeta.helper!, /Automatic.*3 columns/);
  assert.equal(result.enMeta.positionHelperHorizontal, undefined);
  assert.equal(result.enMeta.unknownLabel, undefined);
  assert.equal(result.enMeta.unknownHelper, undefined);
  assert.equal(result.enMeta.initialValue, "auto");

  assert.equal(result.countAfterNoop, 0);
  assert.equal(result.afterSet3.value, "3");
  assert.equal(result.afterSet3.config?.features_columns, 3);
  assert.equal(result.afterVertical?.vertical, true);
  assert.equal(result.afterVertical?.features_columns, 3);
  assert.equal(result.afterVerticalColumns2?.vertical, true);
  assert.equal(result.afterVerticalColumns2?.features_position, "inline");
  assert.equal(result.afterVerticalColumns2?.features_columns, 2);
  assert.match(result.positionHelperVerticalEn!, /vertical layout/i);

  assert.equal(result.hintVisibleBefore, true);
  assert.equal(result.afterDraftColumns4.hintStillVisible, true);
  assert.equal(result.afterDraftColumns4.config?.features_columns, 4);
  assert.equal(result.afterDraftColumns4.config?.features_position, "inline");

  for (const cleared of [result.afterAuto, result.afterEmpty, result.afterUndefined]) {
    assert.equal(Object.hasOwn(cleared!, "features_columns"), false);
  }

  assert.equal(result.ptMeta.label, "Colunas dos controles");
  assert.match(result.ptMeta.helper!, /Automático.*3 colunas/);
  assert.match(result.ptMeta.positionHelperVertical!, /layout vertical/i);
  assert.equal(result.ptMeta.autoLabel, "Automático");

  assert.equal(result.visibleWithOnlyColumns, true);
  assert.equal(result.hiddenAfterReset, true);
});

test("editor imports native Tile YAML lazily via ha-yaml-editor, validates errors safely, and replaces card config", async () => {
  const result = await page.evaluate(async () => {
    const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
    document.body.append(editor);
    const hassEn = window.makeHass({ language: "en" });
    editor.hass = hassEn;
    editor.setConfig({
      type: "custom:multi-entity-tile",
      entity: "light.desk",
      icon_entity: "switch.desk",
      title_entity: "sensor.progress",
      states: [{ entity: "sensor.missing_old" }],
      controls: [{ type: "toggle", entity: "switch.desk" }],
    });

    const published: CardConfig[] = [];
    let leakedValueChanged = 0;
    editor.addEventListener("config-changed", ({ detail }) => published.push(detail.config));
    editor.addEventListener("value-changed", () => { leakedValueChanged++; });

    const root = editor.shadowRoot!;
    const panel = root.querySelector<FixtureElement>(".import-tile-panel")!;
    const toggle = () => panel.shadowRoot!.querySelector<HTMLButtonElement>("button")!.click();
    const inputHost = root.querySelector<HTMLElement>(".import-tile-input")!;
    const hint = root.querySelector<HTMLElement>(".import-hint")!;
    const button = root.querySelector<FixtureElement>(".import-tile-btn")!;
    const heading = root.querySelector<HTMLElement>(".import-tile-heading")!;
    const helper = root.querySelector<HTMLElement>(".import-tile-helper")!;
    const buttonLabel = root.querySelector<HTMLElement>(".import-tile-btn-label")!;

    // Collapsed by default: no ha-yaml-editor mounted.
    const initial = {
      expanded: panel.expanded,
      childCount: inputHost.childElementCount,
      disabled: button.disabled,
      heading: heading.textContent,
      helper: helper.textContent,
      buttonLabel: buttonLabel.textContent,
    };

    // Clicking disabled import button is a no-op.
    button.click();

    // Expand lazily mounts ha-yaml-editor and forwards hass.
    toggle();
    const yamlEditor = inputHost.querySelector("ha-yaml-editor") as (HTMLElement & {
      hass: unknown; autoUpdate: boolean; required: boolean;
    }) | null;
    // Duplicate expand event does not remount.
    panel.dispatchEvent(new CustomEvent("expanded-will-change", { detail: { expanded: true } }));
    const sameEditorInstance = inputHost.querySelector("ha-yaml-editor") === yamlEditor;
    const mountedProps = {
      mounted: Boolean(yamlEditor),
      sameEditorInstance,
      hassForwarded: yamlEditor?.hass === hassEn,
      autoUpdate: yamlEditor?.autoUpdate,
      required: yamlEditor?.required,
    };

    // Hass updates forward to mounted ha-yaml-editor.
    const hassEn2 = window.makeHass({ language: "en" });
    editor.hass = hassEn2;
    const hassUpdatedWhileMounted = yamlEditor?.hass === hassEn2;

    const emitYaml = (detail: { value?: unknown; isValid?: boolean; errorMsg?: string }) => {
      yamlEditor!.dispatchEvent(new CustomEvent("value-changed", { bubbles: true, composed: true, detail }));
    };

    // Syntax error with HTML-like message renders as textContent (no XSS) and disables Import.
    emitYaml({ isValid: false, errorMsg: "<img src=x onerror=1> bad indent" });
    const syntaxWithMsg = {
      disabled: button.disabled,
      hintHidden: hint.hidden,
      hintText: hint.textContent,
      hintHtmlChildren: hint.childElementCount,
    };
    button.click();

    // Syntax error without errorMsg uses localized fallback message.
    emitYaml({ isValid: false });
    const syntaxFallbackEn = hint.textContent;

    // Empty / null clears error and keeps Import disabled.
    emitYaml({ isValid: true, value: "" });
    const afterCleared = { disabled: button.disabled, hintHidden: hint.hidden };

    // Validation errors in EN leave config untouched.
    const enErrors: string[] = [];
    for (const bad of [
      ["not-an-object"],
      { type: "entities", entity: "light.desk" },
      { type: { bad: 1 }, entity: "light.desk" },
      { type: "tile", entity: "invalid" },
      { type: "tile", entity: "light.desk", features_position: "top" },
      { type: "tile", entity: "light.desk", states: [{ entity: "light.desk" }] },
      { type: "tile", entity: "light.desk", state_content: "" },
      { type: "tile", entity: "light.desk", features: [{ type: "" }] },
    ]) {
      emitYaml({ isValid: true, value: bad });
      button.click();
      enErrors.push(hint.textContent ?? "");
    }

    // Dynamic localization to pt-BR refreshes panel labels and error messages.
    editor.hass = window.makeHass({ language: "pt-BR" });
    const ptLabels = {
      heading: heading.textContent,
      helper: helper.textContent,
      buttonLabel: buttonLabel.textContent,
      ariaLabel: panel.getAttribute("aria-label"),
    };
    const ptErrors: string[] = [];
    for (const bad of [
      { type: "entities", entity: "light.desk" },
      { type: "tile", entity: "light.desk", features_position: "side" },
    ]) {
      emitYaml({ isValid: true, value: bad });
      button.click();
      ptErrors.push(hint.textContent ?? "");
    }
    emitYaml({ isValid: false });
    const syntaxFallbackPt = hint.textContent;
    const countAfterErrors = published.length;

    // Collapsing unmounts ha-yaml-editor and clears state; subsequent hass updates don't touch unmounted editor.
    toggle();
    const afterCollapse = {
      expanded: panel.expanded,
      childCount: inputHost.childElementCount,
      hintHidden: hint.hidden,
      disabled: button.disabled,
    };
    const hassAfterCollapse = window.makeHass({ language: "en" });
    editor.hass = hassAfterCollapse;
    const unmountedHassUnchanged = yamlEditor?.hass !== hassAfterCollapse;

    // Create an invalid Content draft and an uncommitted control draft to verify import wipes them cleanly.
    const contentForm = root.querySelector<FixtureElement>(".content")!;
    contentForm.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...contentForm.data, entity: "" } },
    }));
    const configHintWasVisible = !root.querySelector<HTMLElement>(".config-hint")!.hidden;
    root.querySelector<FixtureElement>(".add-control")!.click();
    root.querySelector<FixtureElement>(".back-button")!.click();

    // Expand and import a full native Tile config with state_content, features, and prototype pollution keys.
    toggle();
    const yamlEditor2 = inputHost.querySelector("ha-yaml-editor")!;
    const rawImport = JSON.parse(JSON.stringify({
      type: "tile",
      entity: "light.desk",
      name: "Desk Lamp",
      color: "amber",
      state_content: ["state", "brightness"],
      features: [{ type: "toggle" }, { type: "light-brightness" }],
      tap_action: { action: "toggle" },
    })) as Record<string, unknown>;
    Object.defineProperty(rawImport, "__proto__", { value: { polluted: true }, enumerable: true });
    yamlEditor2.dispatchEvent(new CustomEvent("value-changed", {
      bubbles: true,
      composed: true,
      detail: { isValid: true, value: rawImport },
    }));
    button.click();

    const afterMainImport = {
      config: published.at(-1),
      panelExpanded: panel.expanded,
      childCount: inputHost.childElementCount,
      hintHidden: hint.hidden,
      configHintHidden: root.querySelector<HTMLElement>(".config-hint")!.hidden,
      stateRows: root.querySelectorAll(".state-entries .feature").length,
      controlRows: root.querySelectorAll(".entries .feature").length,
      missingWarningHidden: root.querySelector<HTMLElement>(".missing-warning")!.hidden,
      contentEntity: contentForm.data.entity,
      hasIconEntity: Object.hasOwn(contentForm.data, "icon_entity"),
      hasTitleEntity: Object.hasOwn(contentForm.data, "title_entity"),
      polluted: ({} as Record<string, unknown>).polluted,
    };

    // Exercise additional conversion shapes (string state_content, empty state_content/features, vertical, mixed custom feature).
    const importYaml = (value: unknown) => {
      toggle();
      const ed = inputHost.querySelector("ha-yaml-editor")!;
      ed.dispatchEvent(new CustomEvent("value-changed", { bubbles: true, composed: true, detail: { isValid: true, value } }));
      button.click();
      return published.at(-1);
    };
    const stringState = importYaml({ entity: "light.desk", state_content: "state", features: [] });
    const emptyStatesAndCustom = importYaml({
      type: "tile",
      entity: "light.desk",
      state_content: [],
      features: [{ type: "toggle" }, { type: "custom:my-feature" }],
    });
    const verticalNative = importYaml({
      type: "tile",
      entity: "light.desk",
      vertical: true,
      features: [{ type: "toggle" }],
    });

    // Expanding and disconnecting cleans up the mounted editor.
    toggle();
    const expandedBeforeRemove = panel.expanded && inputHost.childElementCount === 1;
    editor.remove();
    const cleanedOnDisconnect = !panel.expanded && inputHost.childElementCount === 0;

    return {
      initial, mountedProps, hassUpdatedWhileMounted, leakedValueChanged,
      syntaxWithMsg, syntaxFallbackEn, syntaxFallbackPt, afterCleared,
      enErrors, ptLabels, ptErrors, countAfterErrors,
      afterCollapse, unmountedHassUnchanged, configHintWasVisible,
      afterMainImport, stringState, emptyStatesAndCustom, verticalNative,
      expandedBeforeRemove, cleanedOnDisconnect,
    };
  });

  assert.equal(result.initial.expanded, false);
  assert.equal(result.initial.childCount, 0);
  assert.equal(result.initial.disabled, true);
  assert.equal(result.initial.heading, "Import from native Tile");
  assert.match(result.initial.helper!, /YAML.*replaces/i);
  assert.equal(result.initial.buttonLabel, "Import");

  assert.equal(result.mountedProps.mounted, true);
  assert.equal(result.mountedProps.sameEditorInstance, true);
  assert.equal(result.mountedProps.hassForwarded, true);
  assert.equal(result.mountedProps.autoUpdate, false);
  assert.equal(result.mountedProps.required, false);
  assert.equal(result.hassUpdatedWhileMounted, true);
  assert.equal(result.leakedValueChanged, 0);

  assert.equal(result.syntaxWithMsg.disabled, true);
  assert.equal(result.syntaxWithMsg.hintHidden, false);
  assert.equal(result.syntaxWithMsg.hintText, "<img src=x onerror=1> bad indent");
  assert.equal(result.syntaxWithMsg.hintHtmlChildren, 0);
  assert.match(result.syntaxFallbackEn!, /YAML or JSON syntax/);
  assert.match(result.syntaxFallbackPt!, /sintaxe YAML ou JSON/);
  assert.equal(result.afterCleared.disabled, true);
  assert.equal(result.afterCleared.hintHidden, true);

  assert.match(result.enErrors[0]!, /valid native Tile/);
  assert.match(result.enErrors[1]!, /Only native Tile.*entities/);
  assert.match(result.enErrors[2]!, /Only native Tile.*\{"bad":1\}/);
  assert.match(result.enErrors[3]!, /valid entity in entity/);
  assert.match(result.enErrors[4]!, /features_position/);
  assert.match(result.enErrors[5]!, /valid value in states/);
  assert.match(result.enErrors[6]!, /state_content/);
  assert.match(result.enErrors[7]!, /features/);

  assert.equal(result.ptLabels.heading, "Importar de Tile nativo");
  assert.match(result.ptLabels.helper!, /YAML.*substitui/i);
  assert.equal(result.ptLabels.buttonLabel, "Importar");
  assert.equal(result.ptLabels.ariaLabel, "Importar de Tile nativo");
  assert.match(result.ptErrors[0]!, /Tile nativo.*entities/);
  assert.match(result.ptErrors[1]!, /features_position/);
  assert.equal(result.countAfterErrors, 0);

  assert.equal(result.afterCollapse.expanded, false);
  assert.equal(result.afterCollapse.childCount, 0);
  assert.equal(result.afterCollapse.hintHidden, true);
  assert.equal(result.afterCollapse.disabled, true);
  assert.equal(result.unmountedHassUnchanged, true);
  assert.equal(result.configHintWasVisible, true);

  assert.deepEqual(result.afterMainImport.config, {
    type: "custom:multi-entity-tile",
    entity: "light.desk",
    name: "Desk Lamp",
    color: "amber",
    features_position: "bottom",
    tap_action: { action: "toggle" },
    states: [{ entity: "light.desk", attribute: "state" }, { entity: "light.desk", attribute: "brightness" }],
    controls: [{ type: "native", entity: "light.desk", features: [{ type: "toggle" }, { type: "light-brightness" }] }],
  });
  assert.equal(result.afterMainImport.panelExpanded, false);
  assert.equal(result.afterMainImport.childCount, 0);
  assert.equal(result.afterMainImport.hintHidden, true);
  assert.equal(result.afterMainImport.configHintHidden, true);
  assert.equal(result.afterMainImport.stateRows, 2);
  assert.equal(result.afterMainImport.controlRows, 1);
  assert.equal(result.afterMainImport.missingWarningHidden, true);
  assert.equal(result.afterMainImport.contentEntity, "light.desk");
  assert.equal(result.afterMainImport.hasIconEntity, false);
  assert.equal(result.afterMainImport.hasTitleEntity, false);
  assert.equal(result.afterMainImport.polluted, undefined);

  assert.deepEqual(result.stringState, {
    type: "custom:multi-entity-tile",
    entity: "light.desk",
    states: [{ entity: "light.desk", attribute: "state" }],
  });
  assert.deepEqual(result.emptyStatesAndCustom, {
    type: "custom:multi-entity-tile",
    entity: "light.desk",
    features: [{ type: "toggle" }, { type: "custom:my-feature" }],
  });
  assert.deepEqual(result.verticalNative, {
    type: "custom:multi-entity-tile",
    entity: "light.desk",
    vertical: true,
    controls: [{ type: "native", entity: "light.desk", features: [{ type: "toggle" }] }],
  });
  assert.equal(result.expandedBeforeRemove, true);
  assert.equal(result.cleanedOnDisconnect, true);
});

test("editor falls back to JSON textarea import when ha-yaml-editor is unavailable", async () => {
  const isolated = await browser.newPage();
  if (coverage) await isolated.coverage.startJSCoverage({ resetOnNavigation: false });
  try {
    await isolated.addScriptTag({ path: fixture });
    await isolated.evaluate(() => {
      const origGet = customElements.get.bind(customElements);
      customElements.get = ((name: string) => {
        if (name === "ha-yaml-editor") return undefined;
        return origGet(name);
      }) as typeof customElements.get;
    });
    await isolated.addScriptTag({ path: modulePath });

    const result = await isolated.evaluate(async () => {
      const editor = await (customElements.get("multi-entity-tile") as FixtureConstructor).getConfigElement();
      document.body.append(editor);
      editor.hass = window.makeHass({ language: "en" });
      editor.setConfig({ entity: "switch.desk", name: "Old" });

      const published: CardConfig[] = [];
      editor.addEventListener("config-changed", ({ detail }) => published.push(detail.config));

      const root = editor.shadowRoot!;
      const panel = root.querySelector<FixtureElement>(".import-tile-panel")!;
      const toggle = () => panel.shadowRoot!.querySelector<HTMLButtonElement>("button")!.click();
      const inputHost = root.querySelector<HTMLElement>(".import-tile-input")!;
      const helper = root.querySelector<HTMLElement>(".import-tile-helper")!;
      const hint = root.querySelector<HTMLElement>(".import-hint")!;
      const button = root.querySelector<FixtureElement>(".import-tile-btn")!;

      toggle();
      const textarea = inputHost.querySelector<HTMLTextAreaElement>("textarea.import-yaml-fallback");
      const hasYamlEditor = Boolean(inputHost.querySelector("ha-yaml-editor"));
      const enMeta = {
        mounted: Boolean(textarea),
        hasYamlEditor,
        helper: helper.textContent,
        placeholder: textarea?.placeholder,
        ariaLabel: textarea?.getAttribute("aria-label"),
        disabledInitially: button.disabled,
      };

      const setText = (value: string) => {
        textarea!.value = value;
        textarea!.dispatchEvent(new Event("input", { bubbles: true }));
      };

      // Invalid JSON shows localized error without mutating config.
      setText("{bad json");
      const enabledWithText = !button.disabled;
      button.click();
      const badJsonEn = hint.textContent;

      // Switch to pt-BR while textarea is mounted.
      editor.hass = window.makeHass({ language: "pt-BR" });
      const ptMeta = {
        helper: helper.textContent,
        ariaLabel: textarea?.getAttribute("aria-label"),
      };
      button.click();
      const badJsonPt = hint.textContent;
      const countAfterErrors = published.length;

      // Clearing textarea disables button and hides error.
      setText("   ");
      const afterBlank = { disabled: button.disabled, hintHidden: hint.hidden };

      // Valid JSON imports cleanly and collapses panel.
      setText(JSON.stringify({
        type: "tile",
        entity: "light.desk",
        state_content: "brightness",
        features_position: "inline",
        features: [{ type: "toggle" }],
      }));
      button.click();

      const afterImport = {
        config: published.at(-1),
        expanded: panel.expanded,
        childCount: inputHost.childElementCount,
        hintHidden: hint.hidden,
      };
      editor.remove();
      return { enMeta, enabledWithText, badJsonEn, ptMeta, badJsonPt, countAfterErrors, afterBlank, afterImport };
    });

    assert.equal(result.enMeta.mounted, true);
    assert.equal(result.enMeta.hasYamlEditor, false);
    assert.match(result.enMeta.helper!, /JSON.*replaces/i);
    assert.match(result.enMeta.placeholder!, /"type": "tile"/);
    assert.equal(result.enMeta.ariaLabel, "Import from native Tile");
    assert.equal(result.enMeta.disabledInitially, true);
    assert.equal(result.enabledWithText, true);
    assert.match(result.badJsonEn!, /YAML or JSON syntax/);
    assert.match(result.ptMeta.helper!, /JSON.*substitui/i);
    assert.equal(result.ptMeta.ariaLabel, "Importar de Tile nativo");
    assert.match(result.badJsonPt!, /sintaxe YAML ou JSON/);
    assert.equal(result.countAfterErrors, 0);
    assert.equal(result.afterBlank.disabled, true);
    assert.equal(result.afterBlank.hintHidden, true);
    assert.deepEqual(result.afterImport.config, {
      type: "custom:multi-entity-tile",
      entity: "light.desk",
      features_position: "inline",
      states: [{ entity: "light.desk", attribute: "brightness" }],
      controls: [{ type: "native", entity: "light.desk", features: [{ type: "toggle" }] }],
    });
    assert.equal(result.afterImport.expanded, false);
    assert.equal(result.afterImport.childCount, 0);
    assert.equal(result.afterImport.hintHidden, true);
  } finally {
    if (coverage) coverage.addEntries(await isolated.coverage.stopJSCoverage());
    await isolated.close();
  }
});
