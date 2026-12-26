import type { CardConfig, HomeAssistant, StateConfig, StateObject, NativeTileConstructor, HAElement } from "../types.ts";
import { stateColor } from "../state-colors.ts";
import { displayedValue, featureColumns, featurePosition } from "../config.ts";
import { entityFeature, MultiEntityFeature } from "./feature.ts";
import { rendererTag, featureTag } from "../tags.ts";

type TileSources = Pick<CardConfig, "name" | "time_format" | "features_columns"> & {
  title_entity: string;
  alternateStates?: StateConfig[];
};

interface StateField {
  node: HTMLElement;
  display?: HAElement;
  source: StateConfig;
  stateObj?: StateObject;
  color?: string;
}

function defaultStateSources(config: CardConfig, iconEntity: string): StateConfig[] | undefined {
  if (iconEntity === config.entity) return;
  if (config.state_content === undefined) return [{ entity: config.entity }];
  return [config.state_content].flat().map((attribute) => ({ entity: config.entity, attribute }));
}

// Let the native Tile render its own state when it can represent all sources.
// Otherwise hide its state line and return the sources for the secondary slot.
function configureStates(tile: CardConfig, sources: StateConfig[] | undefined, dynamic: boolean) {
  if (sources === undefined) return;
  // Dynamic state lists stay in the secondary slot even when only the icon entity is visible.
  const nativeState = !dynamic && sources.length > 0 && sources.every(({ entity, label }) => entity === tile.entity && !label) &&
    (sources.length === 1 || sources.every(({ attribute }) => attribute));
  const alternateStates = !tile.hide_state && !nativeState ? sources : undefined;
  tile.hide_state ||= !nativeState;
  if (nativeState) {
    const content = sources.map(({ attribute }) => attribute).filter((value): value is string => Boolean(value));
    tile.state_content = content.length ? content : undefined;
  }
  return alternateStates;
}

function configureMoreInfo(tile: CardConfig, options: CardConfig, moreInfoEntity?: string) {
  const target = moreInfoEntity || (tile.entity !== options.entity ? options.entity : undefined);
  if (!target) return;
  if (!options.tap_action) tile.tap_action = { action: "more-info", entity: target };
  for (const actionKey of ["tap_action", "hold_action", "double_tap_action"] as const) {
    const action = tile[actionKey];
    if (action?.action === "more-info" && !action.entity) {
      tile[actionKey] = { ...action, entity: target };
    }
  }
}

// Adapter for the native Tile, whose layout and render tree are internal to HA.
function createTileRenderer(Tile: NativeTileConstructor) {
  return class extends Tile {
    colorResults = new WeakMap<StateConfig, boolean[]>();
    #sources: TileSources | undefined;
    #stateLine: HTMLElement | undefined;
    #stateFields: StateField[] = [];

    constructor() {
      super();
      const nativeLayout = this._featureLayout;
      if (typeof nativeLayout !== "function") return;
      this._featureLayout = (config) => {
        const layout = nativeLayout.call(this, config);
        if (!layout.below.length) return layout;
        const layoutConfig = config.features_columns !== undefined
          ? config
          : { ...config, features_columns: this.#sources?.features_columns };
        const columns = featureColumns(layoutConfig, layout.below.length, layout.inline.length > 0);
        return columns === layout.columns ? layout : { ...layout, columns };
      };
      this._featureRows = (config) => {
        const { below, columns } = this._featureLayout(config);
        return Math.ceil(below.length / Math.max(columns, 1));
      };
    }

    configure(config: CardConfig, dynamicStates = false) {
      const { controls = [], states, title_entity, icon_entity, more_info_entity, ...options } = config;
      const iconEntity = icon_entity || config.entity;
      const stateSources = states ?? defaultStateSources(config, iconEntity);
      const features = (config.features ?? []).map((feature) =>
        iconEntity === config.entity ? feature : entityFeature(config.entity, feature));
      for (const control of controls) {
        if (control.type === "native") {
          features.push(...control.features.map((feature) => entityFeature(control.entity, feature)));
        } else {
          features.push(entityFeature(control.entity, undefined, control));
        }
      }
      const nativeConfig: CardConfig = { ...options, type: "tile", entity: iconEntity, features,
        features_position: featurePosition(config) };
      const alternateStates = configureStates(nativeConfig, stateSources, dynamicStates);
      configureMoreInfo(nativeConfig, options, more_info_entity);
      this.#sources = {
        title_entity: title_entity || config.entity,
        name: config.name,
        time_format: config.time_format,
        features_columns: config.features_columns,
        alternateStates,
      };
      super.setConfig(nativeConfig);
    }

    willUpdate(changed?: Map<PropertyKey, unknown>) {
      const config = this.#sources;
      if (this.hass && this._config && config && config.title_entity !== this._config.entity) {
        const state = this.hass.states[config.title_entity];
        const fallback = typeof config.name === "string" ? config.name : config.title_entity;
        this._config.name = state ? this.hass.formatEntityName(state, config.name) : fallback;
      }
      super.willUpdate(changed);
    }

    updated(changed?: Map<PropertyKey, unknown>) {
      super.updated(changed);
      const features = this.renderRoot.querySelector<HAElement>('hui-card-features[slot="features"]');
      if (features && !features.style.getPropertyValue("--ha-card-feature-divider")) {
        features.style.setProperty("--ha-card-feature-divider", "none");
        features.style.setProperty("--ha-card-feature-divider-inset", "0px");
        features.style.setProperty("--ha-card-feature-column-gap", "var(--ha-card-feature-gap, 12px)");
      }
      if (features) {
        // The native layout stylesheet only declares grids up to two columns.
        const columns = features.columns > 2 ? `repeat(${features.columns}, minmax(0px, 1fr))` : "";
        if (features.style.gridTemplateColumns !== columns) features.style.gridTemplateColumns = columns;
      }
      this.#renderStates();
    }

    setVisibleStates(states: StateConfig[], hass: HomeAssistant | undefined) {
      if (!this.#sources) return;
      this.#sources.alternateStates = states;
      this.#stateLine?.remove();
      this.#stateLine = undefined;
      this.#stateFields = [];
      if (this.hass !== hass) this.hass = hass;
      this.#renderStates();
    }

    #renderStates() {
      const sources = this.#sources?.alternateStates;
      const info = this.renderRoot?.querySelector("ha-tile-info");
      if (!info || !sources?.length || !this.hass) return;
      if (!this.#stateLine || !info.contains(this.#stateLine)) {
        // Own only our content. HA can leave a secondary slot even with hide_state set.
        const secondary = info.querySelector(':scope > [slot="secondary"]');
        const content = document.createElement("span");
        if (!secondary) content.slot = "secondary";
        this.#stateLine = content;
        this.#stateFields = sources.map((source, index) => {
          if (index) content.append(" · ");
          if (source.label) content.append(`${source.label} `);
          const node = document.createElement("span");
          node.className = "state-value";
          content.append(node);
          return { node, source };
        });
        (secondary ?? info).prepend(content);
      }
      for (const field of this.#stateFields) {
        this.#syncStateField(field, this.hass.states[field.source.entity]);
      }
    }

    #syncStateField(field: StateField, obj: StateObject | undefined) {
      if (field.color !== undefined && field.stateObj === obj) return;
      field.stateObj = obj;
      const mounted = field.display?.parentNode === field.node;
      if (obj) {
        if (!field.display) {
          const display = document.createElement("state-display");
          if (field.source.attribute) display.content = [field.source.attribute];
          display.timeFormat = this.#sources?.time_format;
          field.display = display;
        }
        field.display.stateObj = obj;
        if (!mounted) {
          field.node.style.color = "";
          field.node.replaceChildren(field.display);
          field.color = undefined;
        }
      } else if (mounted) {
        // HA's state-display reads stateObj.entity_id during render and throws if stateObj is undefined.
        field.node.replaceChildren();
        field.color = undefined;
      }
      if (!field.source.color && !field.source.color_rules?.length) return;
      this.#applyColor(field);
    }

    refreshColors(changed: Set<StateConfig>) {
      for (const field of this.#stateFields) {
        if (changed.has(field.source)) this.#applyColor(field);
      }
    }

    #applyColor(field: StateField) {
      const target = field.display?.parentNode === field.node ? field.display : field.node;
      const color = stateColor(field.source, displayedValue(field.source, field.stateObj), this.colorResults.get(field.source));
      if (field.color !== color) {
        target.style.color = color;
        field.color = color;
      }
    }
  };
}

export function registerTileRenderer(Tile: NativeTileConstructor) {
  if (customElements.get(rendererTag)) return;
  customElements.define(featureTag, MultiEntityFeature);
  customElements.define(rendererTag, createTileRenderer(Tile));
}
