const tag = "multi-entity-tile";
const isEntityId = (value) => typeof value === "string" && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(value);
const pressServices = {
  button: "press",
  input_button: "press",
  scene: "turn_on",
  script: "turn_on",
};
const validControlTypes = new Set(["native", "button", "toggle", "more-info", "action"]);
const nativeFeatureType = /^[a-z][a-z0-9-]*$/;

const translations = {
  en: {
    controls: {
      native: "Native features",
      button: "Button",
      toggle: "Toggle / Lock",
      "more-info": "More info",
      action: "Perform action",
    },
    fields: {
      entity: "Primary entity",
      control_entity: "Entity",
      name: "Title",
      title_entity: "Title entity",
      icon_entity: "Icon entity",
      more_info_entity: "More info entity",
      states: "Displayed states",
      color: "Color",
      show_entity_picture: "Show entity picture",
      hide_state: "Hide state",
      content_layout: "Content layout",
      label: "Button label",
      accessible_label: "Accessible label",
      on_icon: "Active icon",
      off_icon: "Inactive icon",
      perform_action: "Action (domain.action)",
      data: "Action data",
    },
    ui: {
      content: "Content",
      content_layout_horizontal: "Horizontal",
      content_layout_vertical: "Vertical",
      state_entity: "Entity",
      state_attribute: "Attribute",
      state_label: "Label",
      advanced_options: "Advanced options",
      controls_heading: "Controls",
      add_control: "Add control",
      edit_control: "Edit control",
      back: "Back",
      reorder_control: "Reorder control",
      reorder_control_title: "Drag or use the Up and Down arrow keys",
      no_features_selected: "No features selected",
      visibility: "Visibility",
      visibility_count: (count) => `Visibility (${count} ${count === 1 ? "condition" : "conditions"})`,
      conditional: "Conditional",
      remove: "Remove",
      tile_features: "Tile features",
      features_position: "Features position",
      features_position_bottom: "Bottom",
      features_position_bottom_description: "Displays all features stacked",
      features_position_inline: "Inline",
      features_position_inline_description: "Displays the first feature next to the title and the next ones below",
      features_position_vertical_helper: "Always displayed at the bottom when vertical layout is enabled",
    },
    errors: {
      tile_load: "Could not load Home Assistant's Tile card.",
      visibility_editor_load: "Could not load Home Assistant's visibility editor.",
      invalid_config: "Provide a valid card configuration.",
      invalid_entity: (key) => `Provide a valid entity in ${key}.`,
      invalid_list_entity: (key) => `Each item in ${key} needs a valid entity.`,
      invalid_features: "Provide a valid list in features.",
      invalid_control_type: (kind) => `Invalid control type: ${kind}.`,
      missing_control_entity: "Choose an entity for the control.",
      missing_native_feature: "Add a native feature for the selected entity.",
      invalid_button_entity: (entity) => `Use a button, scene, or script for ${entity}, or choose another control type.`,
      invalid_action: "Provide the action in domain.action format.",
      invalid_control_data: (entity) => `Data for control ${entity} must be an object.`,
      invalid_visibility: (entity) => `Provide a valid list in visibility for ${entity}.`,
      feature_support_unavailable: "Could not verify supported features for the selected entity.",
      unsupported_features: (list) => `Remove features incompatible with this entity: ${list}.`,
      pending_replacement: "Choose a feature for the new entity. The previous control stays on the card.",
    },
  },
  "pt-BR": {
    controls: {
      native: "Recursos nativos",
      button: "Botão",
      toggle: "Interruptor / Trava",
      "more-info": "Mais informações",
      action: "Executar ação do HA",
    },
    fields: {
      entity: "Entidade principal",
      control_entity: "Entidade",
      name: "Título",
      title_entity: "Entidade do título",
      icon_entity: "Entidade do ícone",
      more_info_entity: "Entidade de Mais informações",
      states: "Estados exibidos",
      color: "Cor",
      show_entity_picture: "Mostrar imagem da entidade",
      hide_state: "Ocultar estado",
      content_layout: "Layout do conteúdo",
      label: "Texto no botão",
      accessible_label: "Nome acessível",
      on_icon: "Ícone quando ativo",
      off_icon: "Ícone quando inativo",
      perform_action: "Ação (domínio.ação)",
      data: "Dados da ação",
    },
    ui: {
      content: "Conteúdo",
      content_layout_horizontal: "Horizontal",
      content_layout_vertical: "Vertical",
      state_entity: "Entidade",
      state_attribute: "Atributo",
      state_label: "Rótulo",
      advanced_options: "Opções avançadas",
      controls_heading: "Controles",
      add_control: "Adicionar controle",
      edit_control: "Editar controle",
      back: "Voltar",
      reorder_control: "Reordenar controle",
      reorder_control_title: "Arraste ou use as setas para cima e para baixo",
      no_features_selected: "Nenhum recurso selecionado",
      visibility: "Visibilidade",
      visibility_count: (count) => `Visibilidade (${count} ${count === 1 ? "condição" : "condições"})`,
      conditional: "Condicional",
      remove: "Remover",
      tile_features: "Recursos do Tile",
      features_position: "Posição das funcionalidades",
      features_position_bottom: "Inferior",
      features_position_bottom_description: "Exibe todas as funcionalidades empilhadas",
      features_position_inline: "Em linha",
      features_position_inline_description: "Exibe a primeira funcionalidade ao lado do título e as próximas abaixo",
      features_position_vertical_helper: "Sempre exibida na parte inferior quando o layout vertical está ativado",
    },
    errors: {
      tile_load: "Não foi possível carregar o Tile do Home Assistant.",
      visibility_editor_load: "Não foi possível carregar o editor de visibilidade do Home Assistant.",
      invalid_config: "Informe uma configuração válida para o card.",
      invalid_entity: (key) => `Informe uma entidade válida em ${key}.`,
      invalid_list_entity: (key) => `Cada item em ${key} precisa de uma entidade válida.`,
      invalid_features: "Informe uma lista válida em features.",
      invalid_control_type: (kind) => `Tipo de controle inválido: ${kind}.`,
      missing_control_entity: "Escolha a entidade do controle.",
      missing_native_feature: "Adicione um recurso nativo para a entidade selecionada.",
      invalid_button_entity: (entity) => `Use um botão, cena ou script em ${entity}, ou escolha outro tipo de controle.`,
      invalid_action: "Informe a ação no formato domínio.ação.",
      invalid_control_data: (entity) => `Os dados do controle ${entity} precisam ser um objeto.`,
      invalid_visibility: (entity) => `Informe uma lista válida em visibility para ${entity}.`,
      feature_support_unavailable: "Não foi possível verificar os recursos da entidade selecionada.",
      unsupported_features: (list) => `Remova os recursos incompatíveis com esta entidade: ${list}.`,
      pending_replacement: "Escolha um recurso para a nova entidade. O controle anterior continua no card.",
    },
  },
};

function resolveLanguage(hass) {
  const raw = hass?.locale?.language ?? hass?.language ??
    (typeof document !== "undefined" ? document.documentElement?.lang : "") ?? "";
  return String(raw).toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

function getStrings(hassOrLang) {
  const lang = typeof hassOrLang === "string" && Object.hasOwn(translations, hassOrLang)
    ? hassOrLang
    : resolveLanguage(hassOrLang);
  return translations[lang];
}

let nativeTile;
let visibilityEditorLoader;

function loadNativeTile() {
  if (!nativeTile) {
    nativeTile = (async () => {
      if (!customElements.get("hui-tile-card")) {
        const helpers = await window.loadCardHelpers();
        helpers.createCardElement({ type: "tile", entity: "sun.sun" });
      }
      await customElements.whenDefined("hui-tile-card");
      return customElements.get("hui-tile-card");
    })().catch((error) => {
      nativeTile = undefined;
      throw error;
    });
  }
  return nativeTile;
}

function loadVisibilityEditor() {
  if (customElements.get("hui-card-visibility-editor")) return Promise.resolve(true);
  if (!visibilityEditorLoader) {
    visibilityEditorLoader = (async () => {
      if (typeof window.loadCardHelpers !== "function") return false;
      const helpers = await window.loadCardHelpers();
      helpers.createCardElement({ type: "conditional", conditions: [], card: { type: "tile", entity: "sun.sun" } });
      await customElements.whenDefined("hui-conditional-card");
      const Conditional = customElements.get("hui-conditional-card");
      if (typeof Conditional?.getConfigElement === "function") await Conditional.getConfigElement();
      return Boolean(customElements.get("hui-card-visibility-editor"));
    })().catch(() => {
      visibilityEditorLoader = undefined;
      return false;
    });
  }
  return visibilityEditorLoader;
}

const entitySelector = { entity: {} };
const textSelector = { text: {} };
const iconSelector = { icon: {} };
const field = (label, selector, required = false) => ({ label, selector, required });

function validateConfig(config, lang = resolveLanguage()) {
  const { errors } = getStrings(lang);
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error(errors.invalid_config);
  }
  for (const key of ["entity", "icon_entity", "title_entity", "more_info_entity"]) {
    if ((key === "entity" || (config[key] != null && config[key] !== "")) && !isEntityId(config[key])) {
      throw new Error(errors.invalid_entity(key));
    }
  }
  for (const key of ["states", "controls"]) {
    if (config[key] === undefined) continue;
    if (!Array.isArray(config[key]) || config[key].some((item) => !isEntityId(item?.entity))) {
      throw new Error(errors.invalid_list_entity(key));
    }
  }
  if (config.features != null && (!Array.isArray(config.features) ||
      config.features.some((feature) => typeof feature?.type !== "string" || !feature.type.trim()))) {
    throw new Error(errors.invalid_features);
  }
  for (const control of config.controls ?? []) validateControl(control, lang);
}

function validateControl(control, lang = resolveLanguage()) {
  const { errors } = getStrings(lang);
  const kind = control.type || "button";
  if (!validControlTypes.has(kind)) {
    throw new Error(errors.invalid_control_type(kind));
  }
  if (!isEntityId(control.entity)) {
    throw new Error(errors.missing_control_entity);
  }
  if (kind === "native" && (!Array.isArray(control.features) || !control.features.length ||
      control.features.some((feature) => typeof feature?.type !== "string" || !nativeFeatureType.test(feature.type)))) {
    throw new Error(errors.missing_native_feature);
  }
  if (kind === "button" && !Object.hasOwn(pressServices, control.entity.split(".")[0])) {
    throw new Error(errors.invalid_button_entity(control.entity));
  }
  if (kind === "action" && !isEntityId(control.perform_action)) {
    throw new Error(errors.invalid_action);
  }
  if (control.data !== undefined && (!control.data || typeof control.data !== "object" || Array.isArray(control.data))) {
    throw new Error(errors.invalid_control_data(control.entity));
  }
  if (control.visibility !== undefined && (!Array.isArray(control.visibility) ||
      control.visibility.some((item) => !item || typeof item !== "object" || Array.isArray(item)))) {
    throw new Error(errors.invalid_visibility(control.entity));
  }
}

function serviceFor(control, stateObj) {
  if (!stateObj || stateObj.state === "unavailable") return;
  const domain = control.entity.split(".")[0];
  switch (control.type) {
    case "button":
      return [domain, pressServices[domain]];
    case "action":
      return control.perform_action.split(".");
    case "toggle":
      if (domain === "lock") {
        if (stateObj.state === "locked") return ["lock", "unlock"];
        if (stateObj.state === "unlocked") return ["lock", "lock"];
      } else {
        if (stateObj.state === "on") return [domain, "turn_off"];
        if (stateObj.state === "off") return [domain, "turn_on"];
      }
  }
}

const rendererTag = `${tag}-renderer`;
const featureTag = `${tag}-feature`;
const visibilityTag = `${tag}-visibility`;
const inlineColumns = 3;
const commonHassKeys = [
  "locale", "language", "localize", "entities", "devices", "areas", "floors", "services", "config", "user",
  "connected", "themes", "connection",
];

function collectVisibilityMeta(conditions, fallbackEntity, entities) {
  let hasLocation = false;
  let usesCurrentEntity = false;
  const walk = (list) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      if (item.condition === "location") hasLocation = true;
      const refs = [item.entity_id, item.entity].flat().filter(isEntityId);
      for (const id of refs) entities.add(id);
      if (!refs.length && (item.condition === "state" || item.condition === "numeric_state")) {
        usesCurrentEntity = true;
        if (isEntityId(fallbackEntity)) entities.add(fallbackEntity);
      }
      for (const limit of [item.above, item.below]) {
        if (isEntityId(limit)) entities.add(limit);
      }
      if (Array.isArray(item.conditions)) walk(item.conditions);
    }
  };
  walk(conditions);
  return { hasLocation, usesCurrentEntity };
}

function collectMediaQueries(conditions, queries) {
  if (!Array.isArray(conditions)) return;
  for (const item of conditions) {
    if (!item || typeof item !== "object") continue;
    if (item.condition === "screen" && typeof item.media_query === "string" && item.media_query) {
      queries.add(item.media_query);
    }
    if (Array.isArray(item.conditions)) collectMediaQueries(item.conditions, queries);
  }
}

function evaluateStateCondition(condition, hass, contextEntity) {
  const entityIds = [condition.entity_id ?? condition.entity ?? contextEntity].flat().filter(Boolean);
  if (!entityIds.length) return false;
  return entityIds.every((entityId) => {
    const stateObj = hass?.states?.[entityId];
    const current = stateObj ? stateObj.state : undefined;
    if (condition.state !== undefined) {
      const expected = Array.isArray(condition.state) ? condition.state : [condition.state];
      return expected.includes(current);
    }
    if (condition.state_not !== undefined) {
      const forbidden = Array.isArray(condition.state_not) ? condition.state_not : [condition.state_not];
      return current !== undefined && !forbidden.includes(current);
    }
    return false;
  });
}

function evaluateNumericCondition(condition, hass, contextEntity) {
  const entityIds = [condition.entity_id ?? condition.entity ?? contextEntity].flat().filter(Boolean);
  if (!entityIds.length || (condition.above === undefined && condition.below === undefined)) return false;
  const bound = (limit) => (typeof limit === "string" && isEntityId(limit)
    ? Number(hass?.states?.[limit]?.state) : Number(limit));
  return entityIds.every((entityId) => {
    const value = Number(hass?.states?.[entityId]?.state);
    if (!Number.isFinite(value)) return false;
    if (condition.above !== undefined && !(value > bound(condition.above))) return false;
    if (condition.below !== undefined && !(value < bound(condition.below))) return false;
    return true;
  });
}

function evaluateFallbackCondition(condition, hass, contextEntity) {
  if (!condition || typeof condition !== "object") return true;
  switch (condition.condition) {
    case "state":
      return evaluateStateCondition(condition, hass, contextEntity);
    case "numeric_state":
      return evaluateNumericCondition(condition, hass, contextEntity);
    case "user":
      return Array.isArray(condition.users) && Boolean(hass?.user?.id) && condition.users.includes(hass.user.id);
    case "screen":
      return typeof condition.media_query === "string" && typeof window.matchMedia === "function"
        ? window.matchMedia(condition.media_query).matches : true;
    case "and":
      return Array.isArray(condition.conditions) &&
        condition.conditions.every((item) => evaluateFallbackCondition(item, hass, contextEntity));
    case "or":
      return Array.isArray(condition.conditions) &&
        condition.conditions.some((item) => evaluateFallbackCondition(item, hass, contextEntity));
    case "not":
      return Array.isArray(condition.conditions) &&
        condition.conditions.every((item) => !evaluateFallbackCondition(item, hass, contextEntity));
    default:
      return true;
  }
}

function registerVisibilityObserver() {
  if (customElements.get(visibilityTag)) return;
  const HuiCard = customElements.get("hui-card");
  const Mixin = HuiCard && Object.getPrototypeOf(HuiCard);
  if (typeof Mixin?.prototype?._conditionsVisible === "function" &&
      typeof Mixin?.prototype?.setupConditionalListeners === "function") {
    customElements.define(visibilityTag, class extends Mixin {
      #hass;
      #onChange;
      #last;

      createRenderRoot() {
        return this;
      }

      connectedCallback() {
        super.connectedCallback();
        this._updateVisibility();
      }

      set onChange(fn) {
        this.#last = this.visible;
        this.#onChange = fn;
      }

      set hass(hass) {
        this.#hass = hass;
        this.setupConditionalListeners();
        this._updateVisibility();
      }

      get hass() {
        return this.#hass;
      }

      configure(visibility, entityId) {
        this._conditionContext = entityId ? { entity_id: entityId } : {};
        this._config = { visibility };
        this.setupConditionalListeners();
        this._updateVisibility();
      }

      get visible() {
        return this._conditionsVisible();
      }

      _updateVisibility() {
        const next = this._conditionsVisible();
        if (next === this.#last) return;
        this.#last = next;
        this.#onChange?.(next);
      }
    });
    return;
  }
  customElements.define(visibilityTag, class extends HTMLElement {
    #hass;
    #visibility;
    #entityId;
    #onChange;
    #last;
    #cleanups = [];

    connectedCallback() {
      this.#bindMedia();
      this.#notify();
    }

    disconnectedCallback() {
      this.#unbindMedia();
    }

    set onChange(fn) {
      this.#last = this.visible;
      this.#onChange = fn;
    }

    set hass(hass) {
      this.#hass = hass;
      this.#notify();
    }

    get hass() {
      return this.#hass;
    }

    configure(visibility, entityId) {
      this.#visibility = visibility;
      this.#entityId = entityId;
      if (this.isConnected) this.#bindMedia();
      this.#notify();
    }

    get visible() {
      if (!this.#visibility?.length || !this.#hass) return true;
      return this.#visibility.every((item) => evaluateFallbackCondition(item, this.#hass, this.#entityId));
    }

    #bindMedia() {
      this.#unbindMedia();
      if (typeof window.matchMedia !== "function") return;
      const queries = new Set();
      collectMediaQueries(this.#visibility, queries);
      for (const query of queries) {
        const media = window.matchMedia(query);
        const listener = () => this.#notify();
        media.addEventListener("change", listener);
        this.#cleanups.push(() => media.removeEventListener("change", listener));
      }
    }

    #unbindMedia() {
      for (const cleanup of this.#cleanups) cleanup();
      this.#cleanups = [];
    }

    #notify() {
      const next = this.visible;
      if (next === this.#last) return;
      this.#last = next;
      this.#onChange?.(next);
    }
  });
}

function sameConfig(previous, next) {
  if (previous === next) return true;
  if (!previous || !next || typeof previous !== "object" || typeof next !== "object" ||
      Array.isArray(previous) !== Array.isArray(next)) return false;
  if (Array.isArray(previous) && previous.length !== next.length) return false;
  const keys = Object.keys(previous).filter((key) => previous[key] !== undefined);
  return keys.length === Object.keys(next).filter((key) => next[key] !== undefined).length &&
    keys.every((key) => Object.hasOwn(next, key) && sameConfig(previous[key], next[key]));
}

function entityFeature(entity, feature, control) {
  return { type: `custom:${featureTag}`, entity, feature, control };
}

function featurePosition(config) {
  return config?.vertical ? "bottom" :
    config?.features_position ?? (config?.controls?.length ? "inline" : "bottom");
}

// Adapter for the native Tile, whose layout and render tree are internal to HA.
function createTileRenderer(Tile) {
  return class extends Tile {
    #sources;
    #secondary;
    #stateFields = [];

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

    configure(config) {
      const { controls = [], states, title_entity, icon_entity, more_info_entity, ...options } = config;
      const iconEntity = icon_entity || config.entity;
      const stateSources = states ?? (iconEntity === config.entity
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
          features.push(entityFeature(control.entity, undefined, { ...control, type: control.type || "button" }));
        }
      }
      const nativeConfig = { ...options, type: "tile", entity: iconEntity, features,
        features_position: featurePosition(config) };
      if (stateSources !== undefined) {
        nativeConfig.hide_state = config.hide_state || !nativeState;
        if (nativeState) {
          const content = stateSources.map(({ attribute }) => attribute).filter(Boolean);
          nativeConfig.state_content = content.length ? content : undefined;
        }
      }
      if (!config.tap_action && (more_info_entity || iconEntity !== config.entity)) {
        nativeConfig.tap_action = { action: "more-info", entity: more_info_entity || config.entity };
      }
      super.setConfig(nativeConfig);
      this.#sources = {
        title_entity: title_entity || config.entity,
        name: config.name,
        time_format: config.time_format,
        alternateStates: !config.hide_state && !nativeState ? stateSources : undefined,
      };
    }

    willUpdate(changed) {
      const config = this.#sources;
      if (this.hass && this._config && config && config.title_entity !== this._config.entity) {
        const state = this.hass.states[config.title_entity];
        this._config.name = state
          ? this.hass.formatEntityName(state, config.name)
          : typeof config.name === "string" ? config.name : config.title_entity;
      }
      super.willUpdate(changed);
    }

    updated(changed) {
      super.updated(changed);
      const features = this.renderRoot.querySelector('hui-card-features[slot="features"]');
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
          display.timeFormat = this.#sources.time_format;
          content.append(display);
          return display;
        });
        secondary.prepend(content);
      }
      this.#stateFields.forEach((display, index) => {
        display.stateObj = this.hass.states[sources[index].entity];
      });
    }
  };
}

function registerTileRenderer(Tile) {
  if (customElements.get(rendererTag)) return;
  customElements.define(featureTag, MultiEntityFeature);
  customElements.define(rendererTag, createTileRenderer(Tile));
}

class MultiEntityFeature extends HTMLElement {
  #config;
  #widget;
  #hass;
  #color;
  #position;
  #pending = new WeakSet();

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = ":host { display: block; min-width: 0; }";
    root.append(style);
  }

  setConfig(config) {
    this.#config = config;
    const widget = document.createElement(config.feature ? "hui-card-feature" : "ha-control-button");
    if (config.feature) {
      widget.feature = config.feature;
      widget.context = { entity_id: config.entity };
      widget.color = this.#color;
      widget.position = this.#position;
    } else {
      widget.addEventListener("click", () => this.#runLegacy(widget, config.control));
    }
    this.#widget?.remove();
    this.#widget = widget;
    this.shadowRoot.append(widget);
    this.hass = this.#hass;
  }

  set hass(hass) {
    this.#hass = hass;
    if (!this.#widget) return;
    if (this.#config.feature) this.#widget.hass = hass;
    else this.#updateLegacy(this.#widget, this.#config.control);
  }

  set color(color) {
    this.#color = color;
    if (this.#config?.feature) this.#widget.color = color;
  }

  set position(position) {
    this.#position = position;
    if (this.#config?.feature) this.#widget.position = position;
  }

  #updateLegacy(widget, item) {
    const state = this.#hass?.states[item.entity];
    const active = state?.state === "on" || state?.state === "locked";
    const name = state ? this.#hass.formatEntityName(state) : item.entity;
    const glyph = (item.type === "toggle" && (active ? item.on_icon : item.off_icon)) || item.icon;
    widget.label = item.accessible_label || item.label || name;
    widget.disabled = this.#pending.has(widget) || !state || (item.type !== "more-info" &&
      (state.state === "unavailable" || !serviceFor(item, state)));
    const label = String(glyph ? item.label ?? "" : item.label || name);
    if (glyph && (widget.firstElementChild?.icon !== glyph || widget.textContent !== label)) {
      const icon = document.createElement("ha-icon");
      icon.icon = glyph;
      widget.replaceChildren(icon, label);
    } else if (!glyph && (widget.firstElementChild || widget.textContent !== label)) {
      widget.textContent = label;
    }
  }

  async #runLegacy(widget, item) {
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
    this.#pending.add(widget);
    widget.disabled = true;
    try {
      await this.#hass.callService(domain, service, item.data ?? {}, { entity_id: item.entity });
    } catch {
      // The native service API reports the error.
    } finally {
      this.#pending.delete(widget);
      this.#updateLegacy(widget, item);
    }
  }
}

class MultiEntityTile extends HTMLElement {
  #config;
  #hass;
  #tile;
  #preview = false;
  #layout;
  #entityIds = [];
  #visibilityEntityIds = [];
  #hasLocationVisibility = false;
  #observers = [];
  #visibilityByIndex = [];
  #visibilityMask = "";
  #refreshQueued = false;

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

  static getStubConfig(hass, entities = [], fallback = []) {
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

  setConfig(config) {
    if (this.#config && sameConfig(config, this.#config)) return;
    validateConfig(config, resolveLanguage(this.#hass));
    const snapshot = structuredClone(config);
    this.#config = snapshot;
    this.#entityIds = [...new Set([
      snapshot.entity, snapshot.icon_entity, snapshot.title_entity, snapshot.more_info_entity,
      ...(snapshot.states ?? []).map(({ entity }) => entity),
      ...(snapshot.controls ?? []).map(({ entity }) => entity),
    ].filter(Boolean))];
    this.#setupVisibilityObservers();
    if (this.#tile) this.#mountTile(this.#effectiveConfig());
  }

  #setupVisibilityObservers() {
    for (const observer of this.#observers) observer.element.remove();
    this.#observers = [];
    this.#visibilityByIndex = (this.#config?.controls ?? []).map(() => true);
    const visibilityEntities = new Set();
    let hasLocation = false;
    const grouped = new Map();
    (this.#config?.controls ?? []).forEach((control, index) => {
      if (!control.visibility?.length) return;
      const meta = collectVisibilityMeta(control.visibility, control.entity, visibilityEntities);
      if (meta.hasLocation) hasLocation = true;
      const key = JSON.stringify([meta.usesCurrentEntity ? control.entity : null, control.visibility]);
      let group = grouped.get(key);
      if (!group) {
        group = { visibility: control.visibility, entity: meta.usesCurrentEntity ? control.entity : undefined, indices: [] };
        grouped.set(key, group);
      }
      group.indices.push(index);
    });
    this.#visibilityEntityIds = [...visibilityEntities];
    this.#hasLocationVisibility = hasLocation;
    if (grouped.size) {
      registerVisibilityObserver();
      for (const group of grouped.values()) {
        const element = document.createElement(visibilityTag);
        element.hidden = true;
        this.shadowRoot.append(element);
        element.configure(group.visibility, group.entity);
        if (this.#hass) element.hass = this.#hass;
        const visible = element.visible;
        for (const index of group.indices) this.#visibilityByIndex[index] = visible;
        element.onChange = () => this.#scheduleVisibilityRefresh();
        this.#observers.push({ element, indices: group.indices });
      }
    }
    this.#visibilityMask = this.#computeVisibilityMask();
  }

  #effectiveConfig(config = this.#config) {
    if (!config || !config.controls?.length || this.#preview) return config;
    const controls = config.controls.filter((_, index) => this.#visibilityByIndex[index] !== false);
    return controls.length === config.controls.length ? config : { ...config, controls };
  }

  #computeVisibilityMask() {
    if (this.#preview) return "preview";
    return (this.#config?.controls ?? []).map((_, index) => (this.#visibilityByIndex[index] === false ? "0" : "1")).join("");
  }

  #scheduleVisibilityRefresh() {
    if (this.#refreshQueued) return;
    this.#refreshQueued = true;
    queueMicrotask(() => {
      this.#refreshQueued = false;
      this.#refreshVisibility();
    });
  }

  #refreshVisibility() {
    for (const { element, indices } of this.#observers) {
      const visible = element.visible;
      for (const index of indices) this.#visibilityByIndex[index] = visible;
    }
    const nextMask = this.#computeVisibilityMask();
    if (nextMask === this.#visibilityMask) return;
    this.#visibilityMask = nextMask;
    if (!this.#tile || !this.#config) return;
    const prevGrid = this.getGridOptions();
    this.#tile.configure(this.#effectiveConfig());
    const nextGrid = this.getGridOptions();
    if (nextGrid.rows !== prevGrid.rows || nextGrid.min_columns !== prevGrid.min_columns ||
        nextGrid.columns !== prevGrid.columns) {
      const target = this.parentElement?.tagName === "HUI-CARD" ? this.parentElement : this;
      target.dispatchEvent(new CustomEvent("card-updated", { bubbles: true, composed: true }));
    }
  }

  #mountTile(config = this.#effectiveConfig()) {
    const tile = document.createElement(rendererTag);
    tile.layout = this.#layout;
    tile.inert = this.#preview;
    if (config) tile.configure(config);
    tile.hass = this.#hass;
    if (this.#tile) this.#tile.replaceWith(tile);
    else this.shadowRoot.append(tile);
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
    const below = inline ? Math.ceil(Math.max(0, features - 1) / inlineColumns) : features;
    const height = 1 + Number(!!config?.vertical) + below;
    return { columns: 6, rows: height, min_columns: config?.vertical ? 3 :
      inline && features ? 12 : 6, min_rows: height };
  }

  set layout(layout) {
    this.#layout = layout;
    if (this.#tile) this.#tile.layout = layout;
  }

  set preview(preview) {
    const next = Boolean(preview);
    if (next === this.#preview) return;
    this.#preview = next;
    if (this.#tile) this.#tile.inert = this.#preview;
    this.#refreshVisibility();
  }

  get preview() {
    return this.#preview;
  }

  #visibilityEntitiesChanged(previous, hass) {
    if (this.#visibilityEntityIds.some((id) => hass.states[id] !== previous.states[id])) return true;
    if (!this.#hasLocationVisibility) return false;
    for (const id of Object.keys(hass.states)) {
      if (id.startsWith("person.") && hass.states[id] !== previous.states[id]) return true;
    }
    return false;
  }

  set hass(hass) {
    const previous = this.#hass;
    this.#hass = hass;
    const commonChanged = !previous || !hass ||
      commonHassKeys.some((key) => hass[key] !== previous[key]);
    if (this.#observers.length && (commonChanged || this.#visibilityEntitiesChanged(previous, hass))) {
      for (const { element } of this.#observers) element.hass = hass;
      this.#refreshVisibility();
    }
    if (!this.#tile) return;
    const tilePrevious = this.#tile.hass;
    if (!tilePrevious || !hass ||
        commonHassKeys.some((key) => hass[key] !== tilePrevious[key]) ||
        this.#entityIds.some((id) => hass.states[id] !== tilePrevious.states[id])) {
      this.#tile.hass = hass;
    }
  }
}

const editorTag = `${tag}-editor`;

function validateFeatureSupport(picker, control, lang = resolveLanguage()) {
  const { errors } = getStrings(lang);
  if (!picker.hass?.states[control.entity] || typeof picker._supportsFeatureType !== "function") {
    throw new Error(errors.feature_support_unavailable);
  }
  const unsupported = control.features.filter(({ type }) => !picker._supportsFeatureType(type));
  if (unsupported.length) {
    throw new Error(errors.unsupported_features(unsupported.map(({ type }) => type).join(", ")));
  }
}

function contentLayout(config) {
  return config.vertical ? "vertical" : "horizontal";
}

function contentFormData(config) {
  return { ...config, content_layout: contentLayout(config) };
}

function contentSchema(config, lang = resolveLanguage()) {
  const { ui } = getStrings(lang);
  return [
    { name: "entity", selector: entitySelector, required: true },
    {
      name: "content",
      flatten: true,
      type: "expandable",
      title: ui.content,
      icon: "mdi:text-short",
      schema: [
        { name: "title_entity", selector: entitySelector },
        { name: "name", selector: { entity_name: {} }, context: { entity: config.title_entity ? "title_entity" : "entity" } },
        { name: "icon_entity", selector: entitySelector },
        {
          name: "",
          type: "grid",
          schema: [
            { name: "icon", selector: iconSelector, context: { icon_entity: config.icon_entity ? "icon_entity" : "entity" } },
            { name: "color", selector: { ui_color: { default_color: "state", include_state: true } } },
            { name: "show_entity_picture", selector: { boolean: {} } },
            { name: "hide_state", selector: { boolean: {} } },
          ],
        },
        { name: "states", selector: { object: { multiple: true, label_field: "entity", fields: {
          entity: field(ui.state_entity, entitySelector, true),
          attribute: field(ui.state_attribute, textSelector),
          label: field(ui.state_label, textSelector),
        } } } },
        { name: "more_info_entity", selector: entitySelector },
        {
          name: "content_layout",
          required: true,
          selector: {
            select: {
              mode: "box",
              options: ["horizontal", "vertical"].map((value) => ({
                label: ui[`content_layout_${value}`],
                value,
                image: {
                  src: `/static/images/form/tile_content_layout_${value}.svg`,
                  src_dark: `/static/images/form/tile_content_layout_${value}_dark.svg`,
                  flip_rtl: true,
                },
              })),
            },
          },
        },
      ],
    },
  ];
}

function controlSchema(kind, services, lang = resolveLanguage()) {
  if (kind === "native") return [
    { name: "entity", selector: entitySelector, required: true },
  ];
  const { ui } = getStrings(lang);
  let domains;
  if (kind === "button") domains = Object.keys(pressServices);
  if (kind === "toggle" && services) {
    domains = ["lock", ...Object.keys(services).filter((domain) =>
      services[domain].turn_on && services[domain].turn_off)];
  }
  const presentation = [
    { name: "icon", selector: iconSelector },
    { name: "accessible_label", selector: textSelector },
  ];
  if (kind === "toggle") presentation.push(
    { name: "on_icon", selector: iconSelector },
    { name: "off_icon", selector: iconSelector },
  );
  const schema = [
    { name: "entity", selector: domains ? { entity: { filter: [{ domain: domains }] } } : entitySelector, required: true },
    { name: "label", selector: textSelector },
  ];
  if (kind === "action") schema.push({ name: "perform_action", selector: textSelector, required: true });
  if (kind === "action") presentation.push({ name: "data", selector: { object: {} } });
  schema.push({ name: "", type: "expandable", title: ui.advanced_options, schema: presentation });
  return schema;
}

function featuresPositionSchema(vertical, lang = resolveLanguage()) {
  const { ui } = getStrings(lang);
  return [
    {
      name: "features_position",
      required: true,
      selector: {
        select: {
          mode: "box",
          options: ["bottom", "inline"].map((value) => ({
            label: ui[`features_position_${value}`],
            description: ui[`features_position_${value}_description`],
            value,
            image: {
              src: `/static/images/form/tile_features_position_${value}.svg`,
              src_dark: `/static/images/form/tile_features_position_${value}_dark.svg`,
              flip_rtl: true,
            },
            disabled: Boolean(vertical) && value === "inline",
          })),
        },
      },
    },
  ];
}

const editorTemplate = document.createElement("template");
editorTemplate.innerHTML = `
  <style>
    :host { display: block; }
    [hidden] { display: none !important; }
    .main-view { display: grid; gap: 16px; }
    ha-expansion-panel {
      display: block;
      --expansion-panel-content-padding: 0;
      border-radius: var(--ha-border-radius-md, 12px);
      --ha-card-border-radius: var(--ha-border-radius-md, 12px);
    }
    ha-expansion-panel .panel-content { padding: 12px; }
    ha-expansion-panel > *[slot="header"] {
      margin: 0;
      font-size: inherit;
      font-weight: inherit;
    }
    ha-expansion-panel ha-icon[slot="leading-icon"] {
      color: var(--secondary-text-color);
    }
    .controls-body { display: flex; flex-direction: column; }
    .entries { display: flex; flex-direction: column; }
    .feature { display: flex; align-items: center; }
    .feature .handle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 0;
      background: none;
      padding: 0;
      padding-inline-end: var(--ha-space-2, 8px);
      color: var(--primary-text-color);
      cursor: move;
      cursor: grab;
      touch-action: none;
    }
    .feature .handle > * { pointer-events: none; }
    .feature-content {
      min-height: var(--ha-space-15, 60px);
      font-size: var(--ha-font-size-l, 1rem);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-grow: 1;
      min-width: 0;
      padding-block: 4px;
    }
    .feature-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .secondary {
      font-size: var(--ha-font-size-s, 0.875rem);
      color: var(--secondary-text-color);
    }
    .edit-icon,
    .remove-icon {
      --ha-icon-button-size: var(--ha-space-9, 36px);
      color: var(--secondary-text-color);
      flex-shrink: 0;
    }
    .add-control {
      align-self: flex-start;
      margin-top: var(--ha-space-2, 8px);
    }
    .features-form {
      display: block;
      margin-top: var(--ha-space-6, 24px);
    }
    .sub-view { display: grid; gap: 16px; }
    .sub-header {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: var(--ha-font-size-l, 1.125rem);
    }
    .back-button { flex-shrink: 0; }
    :host(:dir(rtl)) .back-button ha-icon { transform: scaleX(-1); }
    .sub-title { overflow-wrap: anywhere; }
    .control-detail { display: grid; gap: 16px; }
    .visibility-body { display: grid; gap: 8px; }
    .hint { color: var(--error-color, #db4437); font-size: 0.9em; }
  </style>
  <div class="main-view">
    <ha-form class="content"></ha-form>
    <div class="hint config-hint" role="status" hidden></div>
    <ha-expansion-panel class="controls-panel" outlined>
      <ha-icon slot="leading-icon" icon="mdi:list-box"></ha-icon>
      <h3 slot="header" class="controls-heading"></h3>
      <div class="panel-content controls-body">
        <ha-sortable handle-selector=".handle">
          <div class="entries"></div>
        </ha-sortable>
        <ha-button class="add-control" appearance="filled" size="s">
          <ha-icon slot="start" icon="mdi:plus" aria-hidden="true"></ha-icon>
          <span class="add-control-label"></span>
        </ha-button>
        <ha-form class="features-form" hidden></ha-form>
      </div>
    </ha-expansion-panel>
  </div>
  <div class="sub-view" hidden>
    <div class="sub-header">
      <ha-icon-button class="back-button">
        <ha-icon icon="mdi:chevron-left" aria-hidden="true"></ha-icon>
      </ha-icon-button>
      <span class="sub-title"></span>
    </div>
    <div class="sub-body"></div>
  </div>
`;

const rowTemplate = document.createElement("template");
rowTemplate.innerHTML = `
  <div class="feature">
    <button type="button" class="handle">
      <ha-icon icon="mdi:drag-horizontal-variant" aria-hidden="true"></ha-icon>
    </button>
    <div class="feature-content">
      <div class="feature-text">
        <span class="feature-title"></span>
        <span class="secondary"></span>
      </div>
    </div>
    <ha-icon-button class="edit-icon" data-action="edit">
      <ha-icon icon="mdi:pencil" aria-hidden="true"></ha-icon>
    </ha-icon-button>
    <ha-icon-button class="remove-icon" data-action="remove">
      <ha-icon icon="mdi:delete" aria-hidden="true"></ha-icon>
    </ha-icon-button>
  </div>
`;

const detailTemplate = document.createElement("template");
detailTemplate.innerHTML = `
  <div class="control-detail">
    <ha-form></ha-form>
    <ha-expansion-panel class="visibility" outlined>
      <ha-icon slot="leading-icon" icon="mdi:eye"></ha-icon>
      <h3 slot="header" class="visibility-summary"></h3>
      <div class="panel-content visibility-body"></div>
    </ha-expansion-panel>
    <div class="hint" role="status" hidden></div>
  </div>
`;

class MultiEntityTileEditor extends HTMLElement {
  #hass;
  #lang = resolveLanguage();
  #config;
  #mainView;
  #subView;
  #backButton;
  #subTitle;
  #subBody;
  #controlsPanel;
  #form;
  #featuresForm;
  #hint;
  #list;
  #entries = [];
  #editingEntry = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.append(document.importNode(editorTemplate.content, true));
    this.#mainView = root.querySelector(".main-view");
    this.#subView = root.querySelector(".sub-view");
    this.#backButton = root.querySelector(".back-button");
    this.#subTitle = root.querySelector(".sub-title");
    this.#subBody = root.querySelector(".sub-body");
    this.#controlsPanel = root.querySelector(".controls-panel");
    this.#form = root.querySelector(".content");
    this.#featuresForm = root.querySelector(".features-form");
    this.#hint = root.querySelector(".config-hint");
    this.#form.schema = [];
    this.#featuresForm.schema = [];
    this.#list = root.querySelector(".entries");
    const sortable = root.querySelector("ha-sortable");
    sortable.addEventListener("item-moved", (event) => {
      event.stopPropagation();
      const { oldIndex, newIndex } = event.detail;
      // The HA component restores the initial DOM order at the end of the drag.
      queueMicrotask(() => this.#moveControl(oldIndex, newIndex));
    });
    this.#form.computeLabel = ({ name }) => {
      const { fields } = getStrings(this.#lang);
      return Object.hasOwn(fields, name) ? fields[name] : undefined;
    };
    this.#form.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      if (!this.#config) return;
      const { content_layout: layout, ...config } = event.detail.value;
      if ((layout === "horizontal" || layout === "vertical") && layout !== contentLayout(config)) {
        config.vertical = layout === "vertical";
      }
      config.controls = this.#config.controls;
      config.features_position = this.#config.features_position;
      this.#publish(config);
    });
    this.#featuresForm.computeLabel = ({ name }) =>
      name === "features_position" ? getStrings(this.#lang).ui.features_position : undefined;
    this.#featuresForm.computeHelper = ({ name }) =>
      name === "features_position" && this.#config?.vertical
        ? getStrings(this.#lang).ui.features_position_vertical_helper
        : undefined;
    this.#featuresForm.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      if (!this.#config || this.#config.vertical) return;
      const nextPosition = event.detail.value?.features_position;
      if (nextPosition !== "bottom" && nextPosition !== "inline") return;
      if (nextPosition === featurePosition(this.#config)) return;
      this.#publish({ ...this.#config, features_position: nextPosition }, { preserveFormDraft: !this.#hint.hidden });
    });
    root.querySelector(".add-control").addEventListener("click", () => {
      if (!this.#config) return;
      const entry = this.#appendControl({ type: "native", entity: this.#config.entity }, false);
      this.#syncFeaturesForm();
      this.#openEntry(entry);
    });
    this.#backButton.addEventListener("click", () => this.#closeEntry({ restoreFocus: true }));
    this.#applyLanguage();
  }

  #applyLanguage() {
    const { ui } = getStrings(this.#lang);
    const root = this.shadowRoot;
    this.#controlsPanel.setAttribute("aria-label", ui.controls_heading);
    root.querySelector(".controls-heading").textContent = ui.controls_heading;
    root.querySelector(".add-control-label").textContent = ui.add_control;
    this.#backButton.label = ui.back;
    if (this.#config) this.#form.schema = contentSchema(this.#config, this.#lang);
    this.#syncFeaturesForm();
    for (const entry of this.#entries) {
      this.#localizeEntryChrome(entry);
      entry.form.schema = controlSchema(entry.kind, this.#hass?.services, this.#lang);
      if (entry.featureEditor) entry.featureEditor.label = ui.tile_features;
      this.#describe(entry, entry.form.data);
    }
  }

  #localizeEntryChrome(entry) {
    const { ui } = getStrings(this.#lang);
    const handle = entry.row.querySelector(".handle");
    handle.setAttribute("aria-label", ui.reorder_control);
    handle.title = ui.reorder_control_title;
    entry.row.querySelector('[data-action="edit"]').label = ui.edit_control;
    entry.row.querySelector('[data-action="remove"]').label = ui.remove;
  }

  #syncFeaturesForm() {
    const hasItems = this.#entries.length > 0 ||
      (this.#config?.features?.length ?? 0) > 0 ||
      Boolean(this.#config?.features_position);
    this.#featuresForm.hidden = !hasItems;
    if (!this.#config) return;
    this.#featuresForm.schema = featuresPositionSchema(Boolean(this.#config.vertical), this.#lang);
    this.#featuresForm.data = { features_position: featurePosition(this.#config) };
  }

  #openEntry(entry) {
    this.#editingEntry = entry;
    this.#subBody.replaceChildren(entry.detail);
    this.#mainView.hidden = true;
    this.#subView.hidden = false;
    this.#describe(entry, entry.form.data);
    this.#backButton.focus();
  }

  #closeEntry({ restoreFocus = false } = {}) {
    const previous = this.#editingEntry;
    this.#editingEntry = null;
    this.#subView.hidden = true;
    this.#subBody.replaceChildren();
    this.#mainView.hidden = false;
    if (previous) {
      this.#controlsPanel.expanded = true;
      if (restoreFocus && this.#entries.includes(previous)) {
        previous.row.querySelector('[data-action="edit"]').focus();
      }
    }
  }

  setConfig(config) {
    if (this.#config && sameConfig(config, this.#config)) return;
    validateConfig(config, this.#lang);
    const keepEntries = sameConfig(config.controls, this.#config?.controls);
    this.#config = structuredClone(config);
    this.#form.schema = contentSchema(config, this.#lang);
    this.#form.data = contentFormData(config);
    this.#hint.hidden = true;
    if (!keepEntries) {
      if (this.#editingEntry) this.#closeEntry();
      this.#list.replaceChildren();
      this.#entries = [];
      for (const control of config.controls ?? []) this.#appendControl(control, true);
    }
    this.#syncFeaturesForm();
  }

  set hass(hass) {
    const previous = this.#hass;
    this.#hass = hass;
    const nextLang = resolveLanguage(hass);
    const langChanged = nextLang !== this.#lang;
    this.#lang = nextLang;
    this.#form.hass = hass;
    this.#featuresForm.hass = hass;
    if (langChanged) this.#applyLanguage();
    for (const entry of this.#entries) {
      entry.form.hass = hass;
      if (entry.featureEditor) entry.featureEditor.hass = hass;
      if (entry.visibilityEditor) entry.visibilityEditor.hass = hass;
      if (!langChanged && entry.kind === "toggle" && previous?.services !== hass?.services) {
        entry.form.schema = controlSchema(entry.kind, hass?.services, this.#lang);
      }
      const current = entry.form.data;
      if (!langChanged && (previous?.localize !== hass?.localize ||
          previous?.states[current.entity] !== hass?.states[current.entity] ||
          previous?.entities?.[current.entity] !== hass?.entities?.[current.entity])) {
        this.#describe(entry, current);
      }
    }
  }

  #appendControl(config, committed) {
    const row = document.importNode(rowTemplate.content.firstElementChild, true);
    const detail = document.importNode(detailTemplate.content.firstElementChild, true);
    const form = detail.querySelector("ha-form");
    const kind = config.type || "button";
    const entry = { row, detail, form, kind, committed: committed ? config : undefined };
    this.#localizeEntryChrome(entry);
    form.hass = this.#hass;
    form.schema = controlSchema(kind, this.#hass?.services, this.#lang);
    form.data = { ...config };
    form.computeLabel = ({ name }) => {
      const { fields } = getStrings(this.#lang);
      if (name === "entity") return fields.control_entity;
      return Object.hasOwn(fields, name) ? fields[name] : undefined;
    };
    form.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      this.#updateEntry(entry, event.detail.value);
    });
    if (kind === "native") this.#attachFeatureEditor(entry, config);
    const visibilityPanel = detail.querySelector(".visibility");
    visibilityPanel.addEventListener("expanded-will-change", (event) => {
      if (event.detail.expanded) this.#attachVisibilityEditor(entry);
    });
    const handle = row.querySelector(".handle");
    handle.addEventListener("click", (event) => event.preventDefault());
    handle.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const index = this.#entries.indexOf(entry);
      this.#moveControl(index, index + (event.key === "ArrowUp" ? -1 : 1));
      handle.focus();
    });
    row.querySelector('[data-action="edit"]').addEventListener("click", () => this.#openEntry(entry));
    row.querySelector('[data-action="remove"]').addEventListener("click", () => {
      row.remove();
      this.#entries.splice(this.#entries.indexOf(entry), 1);
      if (this.#editingEntry === entry) this.#closeEntry();
      this.#syncFeaturesForm();
      if (entry.committed) this.#publishControls();
    });
    this.#entries.push(entry);
    this.#list.append(row);
    this.#describe(entry, config);
    return entry;
  }

  async #attachVisibilityEditor(entry) {
    if (entry.visibilityEditor || entry.loadingVisibility) return;
    entry.loadingVisibility = true;
    const ready = await loadVisibilityEditor();
    entry.loadingVisibility = false;
    if (!this.#entries.includes(entry) || entry.visibilityEditor) return;
    const body = entry.detail.querySelector(".visibility-body");
    if (!ready) {
      const hint = document.createElement("div");
      hint.className = "hint";
      hint.textContent = getStrings(this.#lang).errors.visibility_editor_load;
      body.replaceChildren(hint);
      return;
    }
    const editor = document.createElement("hui-card-visibility-editor");
    const current = entry.form.data;
    editor.hass = this.#hass;
    editor.entityId = current.entity;
    editor.config = current.visibility?.length ? { visibility: current.visibility } : {};
    editor.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      const visibility = event.detail.value?.visibility;
      const next = { ...entry.form.data };
      if (visibility?.length) next.visibility = visibility;
      else delete next.visibility;
      this.#updateEntry(entry, next);
    });
    entry.visibilityEditor = editor;
    body.replaceChildren(editor);
  }

  #attachFeatureEditor(entry, config) {
    const picker = document.createElement("hui-card-features-editor");
    picker.hass = this.#hass;
    picker.context = { entity_id: config.entity };
    picker.features = config.features ?? [];
    picker.label = getStrings(this.#lang).ui.tile_features;
    entry.featureEditor = picker;
    entry.form.after(picker);

    picker.addEventListener("features-changed", (event) => {
      event.stopPropagation();
      const features = event.detail.features.filter(({ type }) => nativeFeatureType.test(type));
      if (features.length !== event.detail.features.length) return;
      this.#updateEntry(entry, { ...entry.form.data, features });
    });
    picker.addEventListener("edit-detail-element", (event) => {
      event.stopPropagation();
      const { index, elementConfig } = event.detail.subElementConfig;
      this.dispatchEvent(new CustomEvent("edit-sub-element", {
        bubbles: true,
        composed: true,
        detail: {
          type: "feature",
          config: elementConfig,
          context: picker.context,
          saveConfig: (feature) => {
            const features = [...picker.features];
            features[index] = feature;
            this.#updateEntry(entry, { ...entry.form.data, features });
          },
        },
      }));
    });
  }

  #describe(entry, config) {
    const { controls, ui } = getStrings(this.#lang);
    const { row, detail, kind } = entry;
    const obj = this.#hass?.states[config.entity];
    const name = obj ? this.#hass.formatEntityName(obj) : config.entity;
    const label = config.accessible_label || config.label || name;
    row.querySelector(".feature-title").textContent = label || controls[kind];
    if (this.#editingEntry === entry) {
      this.#subTitle.textContent = label || ui.edit_control;
    }
    const features = Array.isArray(config.features) && config.features
      .map((feature) => feature?.type)
      .filter(Boolean)
      .map((type) => this.#hass?.localize(`ui.panel.lovelace.editor.features.types.${type}.label`) || type);
    const count = config.visibility?.length ?? 0;
    const base = features?.length ? features.join(", ") :
      kind === "native" ? ui.no_features_selected : controls[kind];
    const description = count ? `${base} · ${ui.conditional}` : base;
    const secondary = row.querySelector(".secondary");
    secondary.textContent = label ? description : "";
    secondary.hidden = !label || !description;
    detail.querySelector(".visibility-summary").textContent = count
      ? ui.visibility_count(count)
      : ui.visibility;
  }

  #updateEntry(entry, value) {
    if (!this.#entries.includes(entry)) return;
    const control = { ...value, type: entry.kind };
    delete control.row;
    if (Array.isArray(control.visibility) && !control.visibility.length) delete control.visibility;
    for (const key of Object.keys(control)) {
      if (control[key] === undefined || control[key] === "") delete control[key];
    }
    const hint = entry.detail.querySelector(".hint");
    entry.form.data = control;
    this.#describe(entry, control);
    if (entry.visibilityEditor) {
      if (entry.visibilityEditor.entityId !== control.entity) {
        entry.visibilityEditor.entityId = control.entity;
      }
      if (!sameConfig(entry.visibilityEditor.config?.visibility, control.visibility)) {
        entry.visibilityEditor.config = control.visibility?.length ? { visibility: control.visibility } : {};
      }
    }
    if (entry.featureEditor) {
      const picker = entry.featureEditor;
      if (picker.context.entity_id !== control.entity) picker.context = { entity_id: control.entity };
      const features = control.features ?? [];
      if (Array.isArray(features) && picker.features !== features) picker.features = features;
      if (isEntityId(control.entity) && Array.isArray(features) && !features.length) {
        hint.hidden = true;
        if (entry.committed) {
          if (control.entity !== entry.committed.entity) {
            hint.textContent = getStrings(this.#lang).errors.pending_replacement;
            hint.hidden = false;
            return;
          }
          entry.committed = undefined;
          this.#publishControls();
        }
        return;
      }
    }
    try {
      validateControl(control, this.#lang);
      if (entry.featureEditor && (control.entity !== entry.committed?.entity ||
          !sameConfig(control.features, entry.committed.features))) {
        validateFeatureSupport(entry.featureEditor, control, this.#lang);
      }
    } catch (error) {
      hint.textContent = error.message;
      hint.hidden = false;
      return;
    }
    hint.hidden = true;
    entry.committed = control;
    this.#publishControls();
  }

  #moveControl(from, to) {
    const entry = this.#entries[from];
    const target = this.#entries[to];
    if (!entry || !target || from === to) return;
    this.#entries.splice(from, 1);
    this.#entries.splice(to, 0, entry);
    if (to < from) target.row.before(entry.row);
    else target.row.after(entry.row);
    this.#publishControls();
  }

  #publishControls() {
    const controls = this.#entries.flatMap(({ committed }) => {
      if (!committed) return [];
      const control = { ...committed };
      delete control.row;
      return [control];
    });
    this.#publish({ ...this.#config, controls }, { preserveFormDraft: !this.#hint.hidden });
  }

  #publish(config, { preserveFormDraft = false } = {}) {
    for (const key of Object.keys(config)) {
      if (config[key] === undefined) delete config[key];
    }
    try {
      validateConfig(config, this.#lang);
    } catch (error) {
      this.#hint.textContent = error.message;
      this.#hint.hidden = false;
      return;
    }
    if (!preserveFormDraft) {
      this.#hint.hidden = true;
      if (config.title_entity !== this.#config.title_entity || config.icon_entity !== this.#config.icon_entity) {
        this.#form.schema = contentSchema(config, this.#lang);
      }
      this.#form.data = contentFormData(config);
    }
    this.#config = structuredClone(config);
    this.#syncFeaturesForm();
    this.dispatchEvent(new CustomEvent("config-changed", {
      bubbles: true,
      composed: true,
      detail: { config },
    }));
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
