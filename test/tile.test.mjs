import assert from "node:assert/strict";
import { after, before, beforeEach, afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { CoverageCollector } from "./coverage.mjs";

const fixture = fileURLToPath(new URL("./tile-fixture.js", import.meta.url));
const modulePath = fileURLToPath(new URL("../multi-entity-tile.js", import.meta.url));
const coveragePath = process.env.COVERAGE_LCOV;
const coverage = coveragePath ? new CoverageCollector(modulePath, "multi-entity-tile.js") : undefined;
let browser;
let page;

before(async () => { browser = await chromium.launch(); });
after(async () => {
  await browser?.close();
  if (coverage && coveragePath) coverage.writeLcov(coveragePath);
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

test("editor holds incompatible controls in the draft and preserves compatible features", async () => {
  const result = await page.evaluate(async () => {
    const editor = await customElements.get("multi-entity-tile").getConfigElement();
    editor.hass = window.makeHass();
    editor.setConfig({
      entity: "sensor.progress",
      controls: [{
        type: "native", entity: "light.desk",
        features: [{ type: "toggle" }, { type: "light-brightness" }],
      }],
    });
    const configs = [];
    editor.addEventListener("config-changed", ({ detail }) => configs.push(detail.config));
    const root = editor.shadowRoot;
    const form = root.querySelector("details ha-form");
    form.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...form.data, entity: "switch.desk" } },
    }));
    const before = configs.length;
    const hint = root.querySelector("details .hint").textContent;
    const draftEntity = root.querySelector("details strong").textContent;
    root.querySelector("hui-card-features-editor").dispatchEvent(new CustomEvent("features-changed", {
      detail: { features: [{ type: "toggle" }] },
    }));
    return { before, hint, draftEntity, controls: configs.at(-1)?.controls };
  });
  assert.equal(result.before, 0);
  assert.match(result.hint, /light-brightness/);
  assert.equal(result.draftEntity, "switch.desk");
  assert.deepEqual(result.controls, [{ type: "native", entity: "switch.desk", features: [{ type: "toggle" }] }]);
});

test("editor retains the published control until a replacement is ready", async () => {
  const result = await page.evaluate(async () => {
    const editor = await customElements.get("multi-entity-tile").getConfigElement();
    editor.hass = window.makeHass();
    const original = { type: "native", entity: "button.start", features: [{ type: "button" }] };
    const config = { entity: "sensor.progress", controls: [original] };
    editor.setConfig(config);
    const root = editor.shadowRoot;
    const configs = [];
    editor.addEventListener("config-changed", ({ detail }) => configs.push(detail.config));
    const mainForm = root.querySelector(".content");
    const incomplete = { ...config, states: [{}] };
    mainForm.data = incomplete;
    mainForm.dispatchEvent(new CustomEvent("value-changed", { detail: { value: incomplete } }));
    const form = root.querySelector("details ha-form");
    form.dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...original, entity: "sensor.progress" } },
    }));
    const picker = root.querySelector("hui-card-features-editor");
    picker.dispatchEvent(new CustomEvent("features-changed", { detail: { features: [] } }));
    const countBeforeReplacement = configs.length;
    const waiting = root.querySelector("details .hint").textContent;
    picker.dispatchEvent(new CustomEvent("features-changed", { detail: { features: [{ type: "bar-gauge" }] } }));
    const draftPreserved = mainForm.data === incomplete && !root.querySelector(".config-hint").hidden;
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
    const editor = await customElements.get("multi-entity-tile").getConfigElement();
    editor.setConfig({ entity: "sensor.progress" });
    let events = 0;
    editor.addEventListener("config-changed", () => { events++; });
    const root = editor.shadowRoot;
    root.querySelector(".add-control").dispatchEvent(new MouseEvent("click"));
    root.querySelector('[data-action="remove"]').dispatchEvent(new MouseEvent("click"));
    return events;
  });
  assert.equal(emitted, 0);
});

test("editor keeps drafts for equivalent configurations and rejects incomplete states", async () => {
  const result = await page.evaluate(async () => {
    const editor = await customElements.get("multi-entity-tile").getConfigElement();
    const config = { entity: "sensor.progress", name: "Washer", icon_entity: undefined };
    editor.setConfig(config);
    const root = editor.shadowRoot;
    root.querySelector(".add-control").dispatchEvent(new MouseEvent("click"));
    const entry = root.querySelector("details");
    entry.querySelector("ha-form").dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { entity: "button.start" } },
    }));
    const draftWarningHidden = entry.querySelector(".hint").hidden;
    editor.setConfig({ name: "Washer", entity: "sensor.progress" });
    let emitted = 0;
    editor.addEventListener("config-changed", () => { emitted++; });
    root.querySelector(".content").dispatchEvent(new CustomEvent("value-changed", {
      detail: { value: { ...config, states: [{}] } },
    }));
    return { sameEntry: entry === root.querySelector("details"), open: entry.open, draftWarningHidden,
      emitted, error: root.querySelector(".config-hint").textContent };
  });
  assert.equal(result.sameEntry, true);
  assert.equal(result.open, true);
  assert.equal(result.draftWarningHidden, true);
  assert.equal(result.emitted, 0);
  assert.match(result.error, /states/);
});

test("card applies an updated configuration even if its caller reuses the object", async () => {
  const iconEntity = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile");
    const config = { entity: "sensor.progress", icon_entity: "light.desk" };
    card.setConfig(config);
    await customElements.whenDefined("multi-entity-tile-renderer");
    config.icon_entity = "switch.desk";
    card.setConfig(config);
    return card.shadowRoot.querySelector("multi-entity-tile-renderer")._config.entity;
  });
  assert.equal(iconEntity, "switch.desk");
});

test("three-column layout leaves its stylesheet unchanged on subsequent renders", async () => {
  const writes = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile");
    const control = { type: "native", entity: "button.start", features: [{ type: "button" }] };
    card.setConfig({ entity: "sensor.progress", controls: Array(4).fill(control) });
    card.hass = window.makeHass();
    await customElements.whenDefined("multi-entity-tile-renderer");
    const renderer = card.shadowRoot.querySelector("multi-entity-tile-renderer");
    const features = renderer.renderRoot.querySelector("hui-card-features");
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
    const card = document.createElement("multi-entity-tile");
    const config = {
      entity: "sensor.progress", icon_entity: "light.desk", more_info_entity: "button.start",
      states: [{ entity: "sensor.progress" }, { entity: "switch.desk", label: "Extra" }],
      controls: [{ type: "native", entity: "button.start", features: [{ type: "button" }] }],
    };
    card.setConfig(config);
    const hass = window.makeHass();
    card.hass = hass;
    await customElements.whenDefined("multi-entity-tile-renderer");
    const native = card.shadowRoot.querySelector("multi-entity-tile-renderer");
    card.setConfig(structuredClone(config));
    const initialWrites = native.hassWrites;
    for (let index = 0; index < 10_000; index++) {
      card.hass = { ...hass, states: { ...hass.states, "sensor.unrelated": { state: String(index) } } };
    }
    const unrelatedWrites = native.hassWrites - initialWrites;
    card.hass = { ...hass, states: { ...hass.states, "sensor.progress": { state: "40" } } };
    return {
      native: native._config, unrelatedWrites,
      relevantWrites: native.hassWrites - initialWrites,
      sameRenderer: native === card.shadowRoot.querySelector("multi-entity-tile-renderer"),
      displays: [...native.renderRoot.querySelectorAll("state-display")].map((node) => node.stateObj.state),
    };
  });
  assert.equal(result.native.entity, "light.desk");
  assert.deepEqual(result.native.icon_tap_action, { action: "toggle" });
  assert.deepEqual(result.native.tap_action, { action: "more-info", entity: "button.start" });
  assert.equal(result.native.features[0].entity, "button.start");
  assert.deepEqual(result.native.features[0].feature, { type: "button" });
  assert.deepEqual(result.displays, ["40", "off"]);
  assert.equal(result.unrelatedWrites, 0);
  assert.equal(result.relevantWrites, 1);
  assert.equal(result.sameRenderer, true);
});

test("feature wrapper applies props before configuration and retains a legacy icon", async () => {
  const result = await page.evaluate(async () => {
    document.createElement("multi-entity-tile");
    await customElements.whenDefined("multi-entity-tile-feature");
    const feature = document.createElement("multi-entity-tile-feature");
    const hass = window.makeHass();
    feature.hass = hass;
    feature.color = "blue";
    feature.position = "inline";
    feature.setConfig({ entity: "button.start", feature: { type: "button" } });
    const native = feature.shadowRoot.lastElementChild;
    feature.setConfig({
      entity: "button.start", control: { type: "button", entity: "button.start", icon: "mdi:play", label: 1 },
    });
    const button = feature.shadowRoot.lastElementChild;
    const icon = button.firstElementChild;
    feature.hass = { ...hass };
    return { applied: native.hass === hass && native.color === "blue" && native.position === "inline",
      sameIcon: !!icon && button.firstElementChild === icon };
  });
  assert.deepEqual(result, { applied: true, sameIcon: true });
});

test("reports malformed identifiers and feature lists as configuration errors", async () => {
  const messages = await page.evaluate(() => {
    const card = document.createElement("multi-entity-tile");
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
        return error.message;
      }
    });
  });
  assert.match(messages[0], /configuration/);
  assert.match(messages[1], /entity/);
  assert.match(messages[2], /features/);
  assert.match(messages[3], /visibility/);
});

test("card updates conditional controls dynamically, deduplicates observers and honors preview mode", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile");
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
    const renderer = card.shadowRoot.querySelector("multi-entity-tile-renderer");
    const observerCount = card.shadowRoot.querySelectorAll("multi-entity-tile-visibility").length;
    const lockedCount = renderer._config.features.length;
    const lockedRows = card.getGridOptions().rows;

    let cardUpdates = 0;
    card.addEventListener("card-updated", () => { cardUpdates++; });
    const writesBefore = renderer.hassWrites;
    for (let i = 0; i < 1000; i++) {
      card.hass = { ...hass, states: { ...hass.states, "sensor.other": { state: String(i) } } };
    }
    const unrelatedWrites = renderer.hassWrites - writesBefore;

    card.hass = { ...hass, states: { ...hass.states, "lock.desk": { entity_id: "lock.desk", state: "unlocked" } } };
    const unlockedCount = renderer._config.features.length;
    const unlockedRows = card.getGridOptions().rows;
    const sameRenderer = renderer === card.shadowRoot.querySelector("multi-entity-tile-renderer");

    card.hass = { ...hass, states: { ...hass.states, "lock.desk": { entity_id: "lock.desk", state: "locked" } } };
    const relockedCount = renderer._config.features.length;

    card.preview = true;
    const previewCount = renderer._config.features.length;
    card.preview = false;
    const afterPreviewCount = renderer._config.features.length;
    card.remove();
    return {
      observerCount, lockedCount, lockedRows, unrelatedWrites, unlockedCount, unlockedRows,
      sameRenderer, relockedCount, previewCount, afterPreviewCount, cardUpdates,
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
    relockedCount: 1,
    previewCount: 4,
    afterPreviewCount: 1,
    cardUpdates: 4,
  });
});

test("visibility fallback evaluates numeric_state, user, logical groups and current entity", async () => {
  const result = await page.evaluate(async () => {
    const card = document.createElement("multi-entity-tile");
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
    const renderer = card.shadowRoot.querySelector("multi-entity-tile-renderer");
    const whileSwitchOff = renderer._config.features.length;
    card.hass = { ...hass, states: { ...hass.states, "switch.desk": { entity_id: "switch.desk", state: "on" } } };
    const whileAllMet = renderer._config.features.length;
    card.hass = { ...hass, user: { id: "other-user" }, states: { ...hass.states, "switch.desk": { entity_id: "switch.desk", state: "on" } } };
    const wrongUser = renderer._config.features.length;
    card.remove();
    return { whileSwitchOff, whileAllMet, wrongUser };
  });
  assert.deepEqual(result, { whileSwitchOff: 0, whileAllMet: 1, wrongUser: 0 });
});

test("editor lazily mounts visibility editor, preserves conditions and removes empty lists", async () => {
  const result = await page.evaluate(async () => {
    const editor = await customElements.get("multi-entity-tile").getConfigElement();
    document.body.append(editor);
    editor.hass = window.makeHass();
    editor.setConfig({
      entity: "lock.desk",
      controls: [{ type: "native", entity: "button.start", features: [{ type: "button" }] }],
    });
    const configs = [];
    editor.addEventListener("config-changed", ({ detail }) => configs.push(detail.config));
    const root = editor.shadowRoot;
    const entry = root.querySelector(".entries > details");
    const beforeOpen = Boolean(entry.querySelector("hui-card-visibility-editor"));
    const visPanel = entry.querySelector(".visibility");
    visPanel.open = true;
    visPanel.dispatchEvent(new Event("toggle"));
    await Promise.resolve();
    const visEd = entry.querySelector("hui-card-visibility-editor");
    const initialEntityId = visEd?.entityId;
    const cond = [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }];
    visEd.dispatchEvent(new CustomEvent("value-changed", {
      bubbles: true,
      detail: { value: { visibility: cond } },
    }));
    const added = configs.at(-1)?.controls?.[0];
    const summaryWithCond = entry.querySelector(".visibility-summary").textContent;
    const captionWithCond = entry.querySelector(".caption").textContent;

    visEd.dispatchEvent(new CustomEvent("value-changed", {
      bubbles: true,
      detail: { value: {} },
    }));
    const cleared = configs.at(-1)?.controls?.[0];
    const summaryCleared = entry.querySelector(".visibility-summary").textContent;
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
    const editor = await customElements.get("multi-entity-tile").getConfigElement();
    editor.hass = window.makeHass({ language: "en" });
    editor.setConfig({
      entity: "lock.desk",
      controls: [{
        type: "native", entity: "button.start", features: [{ type: "button" }],
        visibility: [{ condition: "state", entity_id: "lock.desk", state: "unlocked" }],
      }],
    });
    const root = editor.shadowRoot;
    const enHeading = root.querySelector(".controls-heading").textContent;
    const enAdd = root.querySelector(".add-control-label").textContent;
    const enVis = root.querySelector(".visibility-summary").textContent;
    const enRemove = root.querySelector('[data-action="remove"]').textContent;
    const enEntityLabel = root.querySelector(".content").computeLabel({ name: "entity" });

    editor.hass = window.makeHass({ language: "pt-BR" });
    const ptHeading = root.querySelector(".controls-heading").textContent;
    const ptAdd = root.querySelector(".add-control-label").textContent;
    const ptVis = root.querySelector(".visibility-summary").textContent;
    const ptRemove = root.querySelector('[data-action="remove"]').textContent;
    const ptEntityLabel = root.querySelector(".content").computeLabel({ name: "entity" });

    const card = document.createElement("multi-entity-tile");
    card.hass = window.makeHass({ language: "pt-BR" });
    let ptError = "";
    try {
      card.setConfig({ entity: "invalid" });
    } catch (error) {
      ptError = error.message;
    }

    return {
      enHeading, enAdd, enVis, enRemove, enEntityLabel,
      ptHeading, ptAdd, ptVis, ptRemove, ptEntityLabel, ptError,
      cardMeta: window.customCards.find((entry) => entry.type === "multi-entity-tile"),
    };
  });
  assert.equal(result.enHeading, "Controls");
  assert.equal(result.enAdd, "Add native controls");
  assert.equal(result.enVis, "Visibility (1 condition)");
  assert.equal(result.enRemove, "Remove");
  assert.equal(result.enEntityLabel, "Primary entity");

  assert.equal(result.ptHeading, "Controles");
  assert.equal(result.ptAdd, "Adicionar controles nativos");
  assert.equal(result.ptVis, "Visibilidade (1 condição)");
  assert.equal(result.ptRemove, "Remover");
  assert.equal(result.ptEntityLabel, "Entidade principal");
  assert.match(result.ptError, /entidade válida/);
  assert.equal(result.cardMeta?.name, "Multi-Entity Tile");
});
