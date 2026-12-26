import type { FixtureElement } from "./types.ts";
import type { CardConfig, HomeAssistant, StateObject, VisibilityCondition } from "../src/types.ts";
const featureTypes: Record<string, string[]> = {
  "button.start": ["button"],
  "sensor.progress": ["bar-gauge"],
  "light.desk": ["toggle", "light-brightness"],
  "switch.desk": ["toggle"],
  "lock.desk": ["lock-commands"],
};

// Playwright serializes page callbacks without their Node imports.
window.requireFixture = (value, description) => {
  if (value == null) throw new Error(`Missing fixture: ${description}`);
  return value;
};

window.makeHass = ({ language = "en" } = {}) => ({
  language,
  locale: { language },
  states: Object.fromEntries(Object.keys(featureTypes).map((entity_id) =>
    [entity_id, { entity_id, state: entity_id === "lock.desk" ? "locked" : "off" }])),
  user: { id: "user-1" },
  formatEntityName: ({ entity_id }: StateObject) => entity_id,
  localize: (key: string) => key,
});

function assertConditions(list: VisibilityCondition[]): asserts list is [VisibilityCondition, ...VisibilityCondition[]] {
  if (!list[0]) throw new Error("Expected a non-empty visibility group");
}

// Opt in before configuring the first conditional control. Other tests exercise the fallback.
window.installNativeVisibility = (evaluate) => {
  const listeners = new Set<ConditionalMixin>();
  class ConditionalMixin extends HTMLElement {
    declare hass?: HomeAssistant;
    declare _config?: { visibility: VisibilityCondition[] };
    declare _conditionContext?: { entity_id?: string };
    declare _updateVisibility: () => void;

    connectedCallback() {
      this.setupConditionalListeners();
    }

    disconnectedCallback() {
      listeners.delete(this);
    }

    setupConditionalListeners() {
      if (this.isConnected && this.hass && this._config) listeners.add(this);
    }

    _conditionsVisible() {
      if (!this._config || !this.hass) return true;
      assertConditions(this._config.visibility);
      return evaluate(this._config.visibility, this.hass, this._conditionContext?.entity_id);
    }
  }
  customElements.define("hui-card", class extends ConditionalMixin {});
  return {
    get listenerCount() { return listeners.size; },
    notify() { for (const listener of listeners) listener._updateVisibility(); },
  };
};

customElements.define("hui-card-features-editor", class extends HTMLElement {
  declare context: { entity_id: string };
  _supportsFeatureType(type: string) {
    return featureTypes[this.context.entity_id]?.includes(type) ?? false;
  }
});

customElements.define("hui-card-visibility-editor", class extends HTMLElement {});

customElements.define("ha-yaml-editor", class extends HTMLElement {
  hass: HomeAssistant | undefined;
  autoUpdate = false;
  required = false;
  value: unknown;
  setValue(value: unknown) {
    this.value = value;
  }
});

customElements.define("ha-expansion-panel", class extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = '<button type="button"><slot name="header"></slot></button><div hidden><slot></slot></div>';
    root.querySelector<FixtureElement>("button")!.addEventListener("click", () => {
      const expanded = !this.expanded;
      this.dispatchEvent(new CustomEvent("expanded-will-change", { detail: { expanded } }));
      this.expanded = expanded;
      this.dispatchEvent(new CustomEvent("expanded-changed", { detail: { expanded } }));
    });
  }

  set expanded(value: boolean) {
    this.shadowRoot!.querySelector<FixtureElement>("div")!.hidden = !value;
  }

  get expanded() {
    return !this.shadowRoot!.querySelector<FixtureElement>("div")!.hidden;
  }
});

customElements.define("hui-tile-card", class extends HTMLElement {
  renderRoot: ShadowRoot;
  hassWrites: number;
  _config?: CardConfig;
  _hass: HomeAssistant | undefined;
  constructor() {
    super();
    this.renderRoot = this.attachShadow({ mode: "open" });
    this.renderRoot.innerHTML = '<style>hui-card-features { display: grid; }</style><ha-tile-info></ha-tile-info><hui-card-features slot="features"></hui-card-features>';
    this.hassWrites = 0;
  }

  setConfig(config: CardConfig) {
    this._config = { icon_tap_action: { action: "toggle" }, ...config };
    const features = this.renderRoot.querySelector<FixtureElement>("hui-card-features")!;
    features.columns = this._featureLayout(config).columns;
    const customFeatures = (config.features ?? []).filter(({ type }) => type.startsWith("custom:"));
    customFeatures.forEach((feature, index) => {
      const tag = feature.type.slice("custom:".length);
      const current = features.children[index];
      // Native feature slots can retain the widget for an unchanged type at the same index.
      if (current?.localName === tag) return;
      const widget = document.createElement(tag) as FixtureElement;
      widget.setConfig(feature);
      if (current) current.replaceWith(widget);
      else features.append(widget);
    });
    while (features.children.length > customFeatures.length) features.lastElementChild!.remove();
  }

  getGridOptions() {
    const config = this._config ?? { entity: "" };
    const rows = 1 + Number(!!config.vertical) + this._featureRows(config);
    return {
      columns: 6,
      rows,
      min_columns: config.vertical ? 3 : config.features_position === "inline" && config.features?.length ? 12 : 6,
      min_rows: rows,
    };
  }

  _featureRows(config: CardConfig) {
    const { below, columns } = this._featureLayout(config);
    return Math.ceil(below.length / Math.max(columns, 1));
  }

  _featureLayout(config: CardConfig) {
    const features = config.features ?? [];
    if (config.features_position !== "inline") return { inline: [], below: features, columns: 1 };
    return { inline: features.slice(0, 1), below: features.slice(1), columns: Math.min(2, features.length - 1) };
  }

  set hass(value: HomeAssistant | undefined) {
    this._hass = value;
    this.hassWrites++;
    for (const feature of Array.from(this.renderRoot.querySelector<FixtureElement>("hui-card-features")!.children) as FixtureElement[]) feature.hass = value;
    this.willUpdate();
    this.updated();
  }

  get hass() {
    return this._hass;
  }

  willUpdate() {}
  updated() {}
});

customElements.define("state-display", class extends HTMLElement {
  #stateObj: { entity_id: string; state: string } | undefined;

  connectedCallback() {
    if (!this.#stateObj) throw new TypeError("Cannot read properties of undefined (reading 'entity_id')");
  }

  set stateObj(value: { entity_id: string; state: string } | undefined) {
    this.#stateObj = value;
    if (this.isConnected && !value) {
      throw new TypeError("Cannot read properties of undefined (reading 'entity_id')");
    }
  }

  get stateObj() {
    return this.#stateObj;
  }
});

customElements.define("ha-control-button", class extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = "<style>:host { display: block; width: 40px; height: 40px; }</style><slot></slot>";
  }
});
