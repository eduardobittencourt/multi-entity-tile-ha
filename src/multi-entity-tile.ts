import type {
  CardConfig, HomeAssistant, NativeTileConstructor, TileRenderer, VisibilityObserver,
  VisibilityGroup, VisibilityDependencies,
} from "./types.ts";
import { validateConfig, sameConfig, featurePosition } from "./config.ts";
import { MultiEntityTileEditor } from "./editor/editor.ts";
import { resolveLanguage, getStrings } from "./localization.ts";
import { inlineColumns, registerTileRenderer } from "./runtime/tile-renderer.ts";
import { tag, rendererTag, visibilityTag, editorTag } from "./tags.ts";
import { collectVisibilityMeta, visibilityEntitiesChanged } from "./visibility/dependencies.ts";
import { registerVisibilityObserver } from "./visibility/observer.ts";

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

const commonHassKeys = [
  "locale", "language", "localize", "entities", "devices", "areas", "floors", "services", "config", "user",
  "connected", "themes", "connection",
];

class MultiEntityTile extends HTMLElement {
  #config!: CardConfig;
  #hass: HomeAssistant | undefined;
  #tile: TileRenderer | undefined;
  #preview = false;
  #layout: unknown;
  #entityIds: string[] = [];
  #observers: { element: VisibilityObserver; dependencies: VisibilityDependencies }[] = [];
  #visibilityByIndex: boolean[] = [];
  #visibilityMask = "";
  #visibilityDirty = false;
  #updatingObservers = false;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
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
    for (const { element } of this.#observers) {
      element.onChange = undefined;
      element.remove();
    }
    this.#visibilityDirty = false;
    this.#observers = [];
    this.#visibilityByIndex = (this.#config?.controls ?? []).map(() => true);
    const grouped = new Map<string, VisibilityGroup>();
    let native: boolean | undefined;
    (this.#config?.controls ?? []).forEach((control, index) => {
      if (!control.visibility?.length) return;
      native ??= registerVisibilityObserver();
      const meta = collectVisibilityMeta(control.visibility, control.entity, native);
      const key = JSON.stringify([meta.entity, control.visibility]);
      let group = grouped.get(key);
      if (!group) {
        group = { visibility: control.visibility, ...meta, indices: [] };
        grouped.set(key, group);
      }
      group.indices.push(index);
    });
    for (const group of grouped.values()) {
      const element = document.createElement(visibilityTag);
      element.hidden = true;
      this.shadowRoot!.append(element);
      element.configure(group.visibility, group.entity);
      if (this.#hass) element.hass = this.#hass;
      const visible = element.visible;
      for (const index of group.indices) this.#visibilityByIndex[index] = visible;
      element.onChange = (next) => {
        for (const index of group.indices) this.#visibilityByIndex[index] = next;
        this.#scheduleVisibilityRefresh();
      };
      this.#observers.push({ element, dependencies: group.dependencies });
    }
    this.#visibilityMask = this.#computeVisibilityMask();
  }

  #effectiveConfig(config = this.#config) {
    if (!config || !config.controls?.length || this.#preview) return config;
    const controls = config.controls.filter((_, index) => this.#visibilityByIndex[index] !== false);
    return controls.length === config.controls.length ? config : { ...config, controls };
  }

  #computeVisibilityMask() {
    return this.#visibilityByIndex.map((visible) => (this.#preview || visible !== false ? "1" : "0")).join("");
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
    const nextMask = this.#computeVisibilityMask();
    if (nextMask === this.#visibilityMask) return;
    this.#visibilityMask = nextMask;
    if (!this.#tile || !this.#config) return;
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

  #mountTile() {
    const config = this.#effectiveConfig();
    if (config) {
      this.#entityIds = [...new Set([
        config.entity, config.icon_entity, config.title_entity, config.more_info_entity,
        ...(config.states ?? []).map(({ entity }) => entity),
        ...(config.controls ?? []).map(({ entity }) => entity),
      ].filter((id): id is string => Boolean(id)))];
    }
    const tile = document.createElement(rendererTag);
    tile.layout = this.#layout;
    tile.inert = this.#preview;
    if (config) tile.configure(config);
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
      (total, control) => total + (control.type === "native" ? control.features!.length : 1), 0);
    const below = inline ? Math.ceil(Math.max(0, features - 1) / inlineColumns) : features;
    const height = 1 + Number(!!config?.vertical) + below;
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
    if (this.#tile) this.#tile.inert = this.#preview;
    this.#refreshVisibility();
  }

  get preview() {
    return this.#preview;
  }

  set hass(hass: HomeAssistant | undefined) {
    const previous = this.#hass;
    this.#hass = hass;
    const commonChanged = !previous || !hass ||
      commonHassKeys.some((key) => hass[key] !== previous[key]);
    const tile = this.#tile;
    try {
      for (const { element, dependencies } of this.#observers) {
        if (commonChanged || visibilityEntitiesChanged(dependencies, previous, hass)) {
          this.#updatingObservers = true;
          element.hass = hass;
        }
      }
    } finally {
      const flush = this.#updatingObservers && this.#visibilityDirty;
      this.#updatingObservers = false;
      if (flush) this.#refreshVisibility();
    }
    // A visibility remount has already received the latest snapshot.
    if (tile && tile === this.#tile && (commonChanged ||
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
