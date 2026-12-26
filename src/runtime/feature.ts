import type { LegacyControl, HomeAssistant, StateObject, FeatureConfig, HAElement } from "../types.ts";
import { entityDomain, pressServices } from "../config.ts";
import { featureTag } from "../tags.ts";

// The saved control snapshot survives a visibility remount. Keep its current button's refresh callback.
const pendingLegacyActions = new WeakMap<LegacyControl, () => void>();

type ServiceCall = [domain: string, service: string];

function toggleService(domain: string, state: string): ServiceCall | undefined {
  if (domain === "lock") {
    if (state === "locked") return ["lock", "unlock"];
    if (state === "unlocked") return ["lock", "lock"];
  } else {
    if (state === "on") return [domain, "turn_off"];
    if (state === "off") return [domain, "turn_on"];
  }
}

function serviceFor(control: LegacyControl, stateObj?: StateObject): ServiceCall | undefined {
  if (!stateObj || stateObj.state === "unavailable") return;
  if (control.type === "action") {
    const [domain, service] = control.perform_action.split(".");
    return domain && service ? [domain, service] : undefined;
  }
  const domain = entityDomain(control.entity);
  if (!control.type || control.type === "button") {
    const service = pressServices.get(domain);
    return service ? [domain, service] : undefined;
  }
  if (control.type === "toggle") return toggleService(domain, stateObj.state);
}

type EntityFeature = { entity: string } & (
  | { feature: FeatureConfig; control?: undefined }
  | { feature?: undefined; control: LegacyControl }
);

export function entityFeature(entity: string, feature: FeatureConfig): FeatureConfig;
export function entityFeature(entity: string, feature: undefined, control: LegacyControl): FeatureConfig;
export function entityFeature(entity: string, feature?: FeatureConfig, control?: LegacyControl): FeatureConfig {
  return { type: `custom:${featureTag}`, entity, feature, control };
}

export class MultiEntityFeature extends HTMLElement {
  #config!: EntityFeature;
  #widget: HAElement | undefined;
  #hass: HomeAssistant | undefined;
  #color: string | undefined;
  #position: string | undefined;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = ":host { display: block; min-width: 0; } ha-control-button { width: 100%; }";
    root.append(style);
  }

  setConfig(config: EntityFeature) {
    this.#config = config;
    const widget = document.createElement(config.feature ? "hui-card-feature" : "ha-control-button");
    if (config.feature) {
      widget.feature = config.feature;
      widget.context = { entity_id: config.entity };
      widget.color = this.#color;
      widget.position = this.#position;
    } else {
      const control = config.control;
      widget.addEventListener("click", () => this.#runLegacy(widget, control));
      if (pendingLegacyActions.has(control)) {
        pendingLegacyActions.set(control, () => this.#updateLegacy(widget, control));
      }
    }
    this.#widget?.remove();
    this.#widget = widget;
    this.shadowRoot!.append(widget);
    this.hass = this.#hass;
  }

  set hass(hass: HomeAssistant | undefined) {
    this.#hass = hass;
    if (!this.#widget) return;
    if (this.#config.feature) this.#widget.hass = hass;
    else this.#updateLegacy(this.#widget, this.#config.control);
  }

  set color(color: string | undefined) {
    this.#color = color;
    if (this.#config?.feature) this.#widget!.color = color;
  }

  set position(position: string | undefined) {
    this.#position = position;
    if (this.#config?.feature) this.#widget!.position = position;
  }

  #updateLegacy(widget: HAElement, item: LegacyControl) {
    const state = this.#hass?.states[item.entity];
    const active = state?.state === "on" || state?.state === "locked";
    const name = state ? this.#hass!.formatEntityName(state) : item.entity;
    const glyph = (item.type === "toggle" && (active ? item.on_icon : item.off_icon)) || item.icon;
    widget.label = item.accessible_label || item.label || name;
    widget.disabled = pendingLegacyActions.has(item) || !state || (item.type !== "more-info" &&
      (state.state === "unavailable" || !serviceFor(item, state)));
    const label = String(glyph ? item.label ?? "" : item.label || name);
    if (glyph && ((widget.firstElementChild as HAElement | null)?.icon !== glyph || widget.textContent !== label)) {
      const icon = document.createElement("ha-icon");
      icon.icon = glyph;
      widget.replaceChildren(icon, label);
    } else if (!glyph && (widget.firstElementChild || widget.textContent !== label)) {
      widget.textContent = label;
    }
  }

  async #runLegacy(widget: HAElement, item: LegacyControl) {
    if (widget.disabled || widget !== this.#widget) return;
    if (item.type === "more-info") {
      this.dispatchEvent(new CustomEvent("hass-more-info", {
        bubbles: true, composed: true, detail: { entityId: item.entity },
      }));
      return;
    }
    const action = serviceFor(item, this.#hass?.states[item.entity]);
    if (!action) return;
    const [domain, service] = action;
    pendingLegacyActions.set(item, () => this.#updateLegacy(widget, item));
    widget.disabled = true;
    try {
      await this.#hass!.callService!(domain, service, item.data ?? {}, { entity_id: item.entity });
    } catch {
      // The native service API reports the error.
    } finally {
      const refresh = pendingLegacyActions.get(item);
      pendingLegacyActions.delete(item);
      refresh!();
    }
  }
}
