import type {
  CardConfig, HomeAssistant, NativeTileConstructor, TileRenderer, StateConfig,
} from "./types.ts";
import { validateConfig, sameConfig, featurePosition, featureColumns, isStateValueHidden } from "./config.ts";
import { MultiEntityTileEditor } from "./editor/editor.ts";
import { resolveLanguage, getStrings } from "./localization.ts";
import { isLiveConditionPreview, subscribeLiveConditionPreview } from "./runtime/preview-conditions.ts";
import { registerTileRenderer } from "./runtime/tile-renderer.ts";
import { tag, rendererTag, editorTag } from "./tags.ts";
import { commonHassChanged } from "./visibility/dependencies.ts";
import { ConditionPool } from "./visibility/pool.ts";

let nativeTile: Promise<NativeTileConstructor> | undefined;

function loadNativeTile() {
  if (!nativeTile) {
    nativeTile = (async () => {
      if (!customElements.get("hui-tile-card")) {
        const helpers = await window.loadCardHelpers();
        helpers.createCardElement({ type: "tile", entity: "sun.sun" });
      }
      await customElements.whenDefined("hui-tile-card");
      return customElements.get("hui-tile-card") as unknown as NativeTileConstructor;
    })().catch((error) => {
      nativeTile = undefined;
      throw error;
    });
  }
  return nativeTile;
}

class MultiEntityTile extends HTMLElement {
  #config!: CardConfig;
  #hass: HomeAssistant | undefined;
  #tile: TileRenderer | undefined;
  #preview = false;
  #unsubscribePreview: (() => void) | undefined;
  #layout: unknown;
  #entityIds: string[] = [];
  #valueFilterEntityIds: string[] = [];
  readonly #observers: ConditionPool;
  readonly #colorResults = new WeakMap<StateConfig, boolean[]>();
  readonly #changedColors = new Set<StateConfig>();
  #visibilityByIndex: boolean[] = [];
  #visibilityMask = "";
  #visibilityDirty = false;
  #updatingObservers = false;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    this.#observers = new ConditionPool(root);
    const style = document.createElement("style");
    style.textContent = ":host { display: block; height: 100%; }";
    root.append(style);
    loadNativeTile().then((Tile) => {
      registerTileRenderer(Tile);
      this.#mountTile();
    }).catch(() => {
      root.append(getStrings(this.#hass).errors.tile_load);
    });
  }

  static getStubConfig(hass: HomeAssistant | undefined, entities: string[] = [], fallback: string[] = []) {
    return { entity: entities[0] || fallback[0] || Object.keys(hass?.states ?? {})[0] || "sun.sun" };
  }

  static async getConfigElement() {
    const tile = await loadNativeTile();
    if (!customElements.get("hui-card-features-editor") || !customElements.get("ha-expansion-panel")) {
      await tile.getConfigElement();
    }
    if (!customElements.get(editorTag)) customElements.define(editorTag, MultiEntityTileEditor);
    return document.createElement(editorTag);
  }

  setConfig(config: unknown) {
    if (this.#config && sameConfig(config, this.#config)) return;
    validateConfig(config, resolveLanguage(this.#hass));
    const snapshot = structuredClone(config);
    // YAML aliases can repeat a control object. Give each slot its own identity.
    if (snapshot.controls) snapshot.controls = snapshot.controls.map((control) => ({ ...control }));
    this.#config = snapshot;
    this.#setupVisibilityObservers();
    if (this.#tile) this.#mountTile();
  }

  #setupVisibilityObservers() {
    this.#observers.clear();
    this.#changedColors.clear();
    this.#visibilityDirty = false;
    // Controls occupy the prefix of the mask. Only changes there require a Tile remount.
    const states = this.#config.hide_state ? [] : this.#config.states ?? [];
    const entries = [...(this.#config.controls ?? []), ...states];
    this.#visibilityByIndex = entries.map(({ visibility, entity }, index) => {
      if (!visibility?.length) return true;
      return this.#observers.watch(visibility, entity, this.#hass, (next) => {
        this.#visibilityByIndex[index] = next;
        this.#scheduleVisibilityRefresh();
      }).visible;
    });
    for (const state of states) this.#watchColors(state);
    this.#updateValueFilterEntities();
    this.#visibilityMask = this.#computeVisibilityMask();
  }

  #watchColors(state: StateConfig) {
    if (!state.color_rules || this.#colorResults.has(state)) return;
    const results: boolean[] = [];
    this.#colorResults.set(state, results);
    state.color_rules.forEach(({ conditions }, index) => {
      if (!conditions) return;
      results[index] = this.#observers.watch(conditions, state.entity, this.#hass, (next) => {
        results[index] = next;
        this.#changedColors.add(state);
        this.#scheduleVisibilityRefresh();
      }).visible;
    });
  }

  #updateValueFilterEntities() {
    if (!this.#config || this.#config.hide_state) {
      this.#valueFilterEntityIds = [];
      return;
    }
    const offset = this.#config.controls?.length ?? 0;
    const ids = new Set<string>();
    this.#config.states?.forEach((state, index) => {
      if ((state.hide_unknown || state.hide_unavailable) && this.#visibilityByIndex[offset + index] !== false) {
        ids.add(state.entity);
      }
    });
    this.#valueFilterEntityIds = [...ids];
  }

  connectedCallback() {
    this.#syncPreviewSubscription();
    if (this.#preview && this.#config) this.#refreshVisibility();
  }

  disconnectedCallback() {
    this.#syncPreviewSubscription();
  }

  get #showAllInPreview() {
    return this.#preview && !isLiveConditionPreview(this.#config);
  }

  #syncPreviewSubscription() {
    if (this.#preview && this.isConnected) {
      this.#unsubscribePreview ??= subscribeLiveConditionPreview(() => {
        if (this.#config) this.#refreshVisibility();
      });
    } else if (this.#unsubscribePreview) {
      this.#unsubscribePreview();
      this.#unsubscribePreview = undefined;
    }
  }

  #effectiveConfig() {
    const config = this.#config;
    if (!config || this.#showAllInPreview || !this.#visibilityMask.includes("0")) return config;
    const offset = config.controls?.length ?? 0;
    return {
      ...config,
      controls: config.controls?.filter((_, index) => this.#visibilityMask[index] !== "0"),
      states: config.states?.filter((_, index) => this.#visibilityMask[index + offset] !== "0"),
    };
  }

  #computeVisibilityMask() {
    const controlCount = this.#config?.controls?.length ?? 0;
    const states = this.#config?.hide_state ? undefined : this.#config?.states;
    return this.#visibilityByIndex.map((visible, index) => {
      if (this.#showAllInPreview) return "1";
      if (visible === false) return "0";
      if (index >= controlCount && states) {
        const state = states[index - controlCount];
        if (state && isStateValueHidden(state, this.#hass?.states[state.entity])) return "0";
      }
      return "1";
    }).join("");
  }

  #scheduleVisibilityRefresh() {
    if (this.#visibilityDirty) return;
    this.#visibilityDirty = true;
    // State updates flush synchronously. Batch notifications from external listeners.
    if (this.#updatingObservers) return;
    queueMicrotask(() => {
      if (this.#visibilityDirty) this.#refreshVisibility();
    });
  }

  #refreshVisibility() {
    this.#visibilityDirty = false;
    this.#updateValueFilterEntities();
    const nextMask = this.#computeVisibilityMask();
    if (nextMask === this.#visibilityMask && this.#changedColors.size) {
      this.#tile?.refreshColors(this.#changedColors);
    }
    this.#changedColors.clear();
    if (nextMask === this.#visibilityMask) return;
    const controlCount = this.#config.controls?.length ?? 0;
    const controlsChanged = nextMask.slice(0, controlCount) !== this.#visibilityMask.slice(0, controlCount);
    this.#visibilityMask = nextMask;
    if (!this.#tile) return;
    if (!controlsChanged) {
      const config = this.#effectiveConfig();
      this.#trackEntities(config);
      this.#tile.setVisibleStates(config.states ?? [], this.#hass);
      return;
    }
    const prevGrid = this.getGridOptions();
    // Native Tile can reuse feature widgets by position and retain their previous entity bindings.
    this.#mountTile();
    const nextGrid = this.getGridOptions();
    if (nextGrid.rows !== prevGrid.rows || nextGrid.min_columns !== prevGrid.min_columns ||
        nextGrid.columns !== prevGrid.columns) {
      const target = this.parentElement?.tagName === "HUI-CARD" ? this.parentElement : this;
      target.dispatchEvent(new CustomEvent("card-updated", { bubbles: true, composed: true }));
    }
  }

  #trackEntities(config: CardConfig) {
    this.#entityIds = [...new Set([
      config.entity, config.icon_entity, config.title_entity, config.more_info_entity,
      ...(config.hide_state ? [] : config.states ?? []).map(({ entity }) => entity),
      ...(config.controls ?? []).map(({ entity }) => entity),
    ].filter((id): id is string => Boolean(id)))];
  }

  #mountTile() {
    const config = this.#effectiveConfig();
    const tile = document.createElement(rendererTag);
    tile.colorResults = this.#colorResults;
    tile.layout = this.#layout;
    tile.inert = this.#preview;
    if (config) {
      this.#trackEntities(config);
      const dynamicStates = !config.hide_state && Boolean(
        this.#config.states?.some((state) => state.color || state.color_rules?.length || state.visibility?.length || state.hide_unknown || state.hide_unavailable),
      );
      tile.configure(config, dynamicStates);
    }
    tile.hass = this.#hass;
    if (this.#tile) this.#tile.replaceWith(tile);
    else this.shadowRoot!.append(tile);
    this.#tile = tile;
  }

  getCardSize() {
    return typeof this.#tile?.getCardSize === "function" ? this.#tile.getCardSize() : this.getGridOptions().rows;
  }

  getGridOptions() {
    if (typeof this.#tile?.getGridOptions === "function") return this.#tile.getGridOptions();
    const config = this.#effectiveConfig();
    const inline = featurePosition(config) === "inline";
    const features = (config?.features?.length ?? 0) + (config?.controls ?? []).reduce(
      (total, control) => total + (control.type === "native" ? control.features.length : 1), 0);
    const belowCount = inline ? Math.max(0, features - 1) : features;
    const columns = featureColumns(config, belowCount, inline);
    const belowRows = Math.ceil(belowCount / Math.max(columns, 1));
    const height = 1 + Number(!!config?.vertical) + belowRows;
    return { columns: 6, rows: height, min_columns: config?.vertical ? 3 :
      inline && features ? 12 : 6, min_rows: height };
  }

  set layout(layout: unknown) {
    this.#layout = layout;
    if (this.#tile) this.#tile.layout = layout;
  }

  set preview(preview: boolean) {
    const next = Boolean(preview);
    if (next === this.#preview) return;
    this.#preview = next;
    this.#syncPreviewSubscription();
    if (this.#tile) this.#tile.inert = this.#preview;
    if (this.#config) this.#refreshVisibility();
  }

  get preview() {
    return this.#preview;
  }

  set hass(hass: HomeAssistant | undefined) {
    const previous = this.#hass;
    this.#hass = hass;
    const commonChanged = !previous || !hass || commonHassChanged(previous, hass);
    const tile = this.#tile;
    const checkValueFilters = !this.#showAllInPreview && this.#valueFilterEntityIds.length > 0 &&
      (commonChanged || this.#valueFilterEntityIds.some((id) => hass.states[id] !== previous.states[id]));
    try {
      this.#updatingObservers = true;
      this.#observers.update(previous, hass, commonChanged);
    } finally {
      const flush = this.#visibilityDirty || checkValueFilters;
      this.#updatingObservers = false;
      if (flush) this.#refreshVisibility();
    }
    // A visibility refresh has already received the latest snapshot.
    if (tile && tile === this.#tile && tile.hass !== hass && (commonChanged ||
        this.#entityIds.some((id) => hass.states[id] !== previous.states[id]))) {
      tile.hass = hass;
    }
  }
}

if (!customElements.get(tag)) {
  customElements.define(tag, MultiEntityTile);
  window.customCards ??= [];
  window.customCards.push({
    type: tag,
    name: "Multi-Entity Tile",
    description: "Tile card with independent entities for the icon, title, states, and controls.",
  });
}
