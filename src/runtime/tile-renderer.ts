import type { CardConfig, StateConfig, NativeTileConstructor, HAElement } from "../types.ts";
import { featurePosition } from "../config.ts";
import { entityFeature, MultiEntityFeature } from "./feature.ts";
import { rendererTag, featureTag } from "../tags.ts";

export const inlineColumns = 3;

// Adapter for the native Tile, whose layout and render tree are internal to HA.
function createTileRenderer(Tile: NativeTileConstructor) {
  return class extends Tile {
    #sources: { title_entity: string; name?: CardConfig["name"]; time_format?: string; alternateStates?: StateConfig[] } | undefined;
    #secondary: Element | undefined;
    #stateFields: HAElement[] = [];

    constructor() {
      super();
      const nativeLayout = this._featureLayout;
      if (typeof nativeLayout !== "function") return;
      this._featureLayout = (config) => {
        const layout = nativeLayout.call(this, config);
        return layout.inline.length && layout.below.length >= inlineColumns
          ? { ...layout, columns: inlineColumns }
          : layout;
      };
      this._featureRows = (config) => {
        const { below, columns } = this._featureLayout(config);
        return Math.ceil(below.length / Math.max(columns, 1));
      };
    }

    configure(config: CardConfig) {
      const { controls = [], states, title_entity, icon_entity, more_info_entity, ...options } = config;
      const iconEntity = icon_entity || config.entity;
      const stateSources: StateConfig[] | undefined = states ?? (iconEntity === config.entity
        ? undefined
        : (config.state_content === undefined
          ? [{ entity: config.entity }]
          : [config.state_content].flat().map((attribute) => ({ entity: config.entity, attribute }))));
      const nativeState = stateSources?.length && stateSources.every(({ entity, label }) =>
        entity === iconEntity && !label) &&
        (stateSources.length === 1 || stateSources.every(({ attribute }) => attribute));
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
      if (stateSources !== undefined) {
        nativeConfig.hide_state = config.hide_state || !nativeState;
        if (nativeState) {
          const content = stateSources.map(({ attribute }) => attribute).filter((value): value is string => Boolean(value));
          nativeConfig.state_content = content.length ? content : undefined;
        }
      }
      const moreInfoTarget = more_info_entity || (iconEntity !== config.entity ? config.entity : undefined);
      if (moreInfoTarget) {
        if (!config.tap_action) {
          nativeConfig.tap_action = { action: "more-info", entity: moreInfoTarget };
        }
        for (const actionKey of ["tap_action", "hold_action", "double_tap_action"] as const) {
          const action = nativeConfig[actionKey];
          if (action?.action === "more-info" && !action.entity) {
            nativeConfig[actionKey] = { ...action, entity: moreInfoTarget };
          }
        }
      }
      super.setConfig(nativeConfig);
      this.#sources = {
        title_entity: title_entity || config.entity,
        name: config.name,
        time_format: config.time_format,
        alternateStates: !config.hide_state && !nativeState ? stateSources : undefined,
      };
    }

    willUpdate(changed?: Map<PropertyKey, unknown>) {
      const config = this.#sources;
      if (this.hass && this._config && config && config.title_entity !== this._config.entity) {
        const state = this.hass.states[config.title_entity];
        this._config.name = state
          ? this.hass.formatEntityName(state, config.name)
          : typeof config.name === "string" ? config.name : config.title_entity;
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
        const columns = features.columns === inlineColumns ? `repeat(${inlineColumns}, minmax(0px, 1fr))` : "";
        if (features.style.gridTemplateColumns !== columns) features.style.gridTemplateColumns = columns;
      }
      const sources = this.#sources?.alternateStates;
      const info = this.renderRoot.querySelector("ha-tile-info");
      if (!info || !sources?.length || !this.hass) return;
      // The Tile can leave an empty secondary slot even with hide_state set.
      let secondary = info.querySelector(':scope > [slot="secondary"]');
      if (secondary !== this.#secondary || !secondary) {
        if (!secondary) {
          secondary = document.createElement("span");
          secondary.slot = "secondary";
          info.append(secondary);
        }
        this.#secondary = secondary;
        const content = document.createDocumentFragment();
        this.#stateFields = sources.map(({ label, attribute }, index) => {
          if (index) content.append(" · ");
          if (label) content.append(`${label} `);
          const display = document.createElement("state-display");
          if (attribute) display.content = [attribute];
          display.timeFormat = this.#sources!.time_format;
          content.append(display);
          return display;
        });
        secondary.prepend(content);
      }
      this.#stateFields.forEach((display, index) => {
        display.stateObj = this.hass!.states[sources[index].entity];
      });
    }
  };
}

export function registerTileRenderer(Tile: NativeTileConstructor) {
  if (customElements.get(rendererTag)) return;
  customElements.define(featureTag, MultiEntityFeature);
  customElements.define(rendererTag, createTileRenderer(Tile));
}
