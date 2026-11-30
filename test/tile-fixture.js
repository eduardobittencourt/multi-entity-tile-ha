const featureTypes = {
  "button.start": ["button"],
  "sensor.progress": ["bar-gauge"],
  "light.desk": ["toggle", "light-brightness"],
  "switch.desk": ["toggle"],
  "lock.desk": ["lock-commands"],
};

window.makeHass = ({ language = "en" } = {}) => ({
  language,
  locale: { language },
  states: Object.fromEntries(Object.keys(featureTypes).map((entity_id) =>
    [entity_id, { entity_id, state: entity_id === "lock.desk" ? "locked" : "off" }])),
  user: { id: "user-1" },
  formatEntityName: ({ entity_id }) => entity_id,
  localize: (key) => key,
});

customElements.define("hui-card-features-editor", class extends HTMLElement {
  _supportsFeatureType(type) {
    return featureTypes[this.context.entity_id]?.includes(type) ?? false;
  }
});

customElements.define("hui-card-visibility-editor", class extends HTMLElement {});

customElements.define("ha-expansion-panel", class extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = '<button type="button"><slot name="header"></slot></button><div hidden><slot></slot></div>';
    root.querySelector("button").addEventListener("click", () => {
      const expanded = !this.expanded;
      this.dispatchEvent(new CustomEvent("expanded-will-change", { detail: { expanded } }));
      this.expanded = expanded;
      this.dispatchEvent(new CustomEvent("expanded-changed", { detail: { expanded } }));
    });
  }

  set expanded(value) {
    this.shadowRoot.querySelector("div").hidden = !value;
  }

  get expanded() {
    return !this.shadowRoot.querySelector("div").hidden;
  }
});

customElements.define("hui-tile-card", class extends HTMLElement {
  constructor() {
    super();
    this.renderRoot = this.attachShadow({ mode: "open" });
    this.renderRoot.innerHTML = '<ha-tile-info></ha-tile-info><hui-card-features slot="features"></hui-card-features>';
    this.hassWrites = 0;
  }

  setConfig(config) {
    this._config = { icon_tap_action: { action: "toggle" }, ...config };
    const features = this.renderRoot.querySelector("hui-card-features");
    features.columns = this._featureLayout(config).columns;
    const customFeatures = (config.features ?? []).filter(({ type }) => type.startsWith("custom:"));
    customFeatures.forEach((feature, index) => {
      const tag = feature.type.slice("custom:".length);
      const current = features.children[index];
      // Native feature slots can retain the widget for an unchanged type at the same index.
      if (current?.localName === tag) return;
      const widget = document.createElement(tag);
      widget.setConfig(feature);
      if (current) current.replaceWith(widget);
      else features.append(widget);
    });
    while (features.children.length > customFeatures.length) features.lastElementChild.remove();
  }

  getGridOptions() {
    const { below, columns } = this._featureLayout(this._config ?? {});
    const rows = 1 + Math.ceil(below.length / Math.max(columns, 1));
    return { columns: 6, rows, min_columns: this._config?.features?.length ? 12 : 6, min_rows: rows };
  }

  _featureLayout(config) {
    const features = config.features ?? [];
    if (config.features_position !== "inline") return { inline: [], below: features, columns: 1 };
    return { inline: features.slice(0, 1), below: features.slice(1), columns: Math.min(2, features.length - 1) };
  }

  set hass(value) {
    this._hass = value;
    this.hassWrites++;
    for (const feature of this.renderRoot.querySelector("hui-card-features").children) feature.hass = value;
    this.willUpdate();
    this.updated();
  }

  get hass() {
    return this._hass;
  }

  willUpdate() {}
  updated() {}
});
