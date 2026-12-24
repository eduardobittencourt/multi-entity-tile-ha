// Generated from TypeScript. Run npm run build; do not edit directly.
"use strict";
(() => {
  // src/localization.ts
  var localeTable = {
    controls: {
      native: ["Native features", "Recursos nativos"],
      button: ["Button", "Bot\xE3o"],
      toggle: ["Toggle / Lock", "Interruptor / Trava"],
      "more-info": ["More info", "Mais informa\xE7\xF5es"],
      action: ["Perform action", "Executar a\xE7\xE3o do HA"]
    },
    fields: {
      entity: ["Primary entity", "Entidade principal"],
      control_entity: ["Entity", "Entidade"],
      name: ["Title", "T\xEDtulo"],
      title_entity: ["Title entity", "Entidade do t\xEDtulo"],
      icon_entity: ["Icon entity", "Entidade do \xEDcone"],
      more_info_entity: ["More info entity", "Entidade de Mais informa\xE7\xF5es"],
      states: ["Displayed states", "Estados exibidos"],
      icon: ["Icon", "\xCDcone"],
      color: ["Color", "Cor"],
      show_entity_picture: ["Show entity picture", "Mostrar imagem da entidade"],
      hide_state: ["Hide state", "Ocultar estado"],
      time_format: ["Time format", "Formato de hora"],
      tap_action: ["On card tap", "Ao tocar no card"],
      hold_action: ["On card hold", "Ao segurar o card"],
      double_tap_action: ["On card double tap", "Ao tocar duas vezes no card"],
      icon_tap_action: ["On icon tap", "Ao tocar no \xEDcone"],
      icon_hold_action: ["On icon hold", "Ao segurar o \xEDcone"],
      icon_double_tap_action: ["On icon double tap", "Ao tocar duas vezes no \xEDcone"],
      label: ["Button label", "Texto no bot\xE3o"],
      accessible_label: ["Accessible label", "Nome acess\xEDvel"],
      on_icon: ["Active icon", "\xCDcone quando ativo"],
      off_icon: ["Inactive icon", "\xCDcone quando inativo"],
      perform_action: ["Action (domain.action)", "A\xE7\xE3o (dom\xEDnio.a\xE7\xE3o)"],
      data: ["Action data", "Dados da a\xE7\xE3o"]
    },
    ui: {
      state_entity: ["Entity", "Entidade"],
      state_attribute: ["Attribute", "Atributo"],
      state_attribute_helper: [
        "Leave empty for the entity state, or choose an attribute or last_changed.",
        "Deixe vazio para o estado da entidade, ou escolha um atributo ou last_changed."
      ],
      state_label: ["Label", "R\xF3tulo"],
      states_heading: ["Displayed states", "Estados exibidos"],
      add_state: ["Add state", "Adicionar estado"],
      edit_state: ["Edit state", "Editar estado"],
      reorder_state: ["Reorder state", "Reordenar estado"],
      advanced_options: ["Advanced options", "Op\xE7\xF5es avan\xE7adas"],
      controls_heading: ["Controls", "Controles"],
      add_control: ["Add control", "Adicionar controle"],
      edit_control: ["Edit control", "Editar controle"],
      back: ["Back", "Voltar"],
      reorder_control: ["Reorder control", "Reordenar controle"],
      reorder_control_title: [
        "Drag or use the Up and Down arrow keys",
        "Arraste ou use as setas para cima e para baixo"
      ],
      no_features_selected: ["No features selected", "Nenhum recurso selecionado"],
      visibility: ["Visibility", "Visibilidade"],
      visibility_count: [
        (count) => `Visibility (${count} ${count === 1 ? "condition" : "conditions"})`,
        (count) => `Visibilidade (${count} ${count === 1 ? "condi\xE7\xE3o" : "condi\xE7\xF5es"})`
      ],
      conditional: ["Conditional", "Condicional"],
      remove: ["Remove", "Remover"],
      tile_features: ["Tile features", "Recursos do Tile"]
    },
    errors: {
      tile_load: [
        "Could not load Home Assistant's Tile card.",
        "N\xE3o foi poss\xEDvel carregar o Tile do Home Assistant."
      ],
      visibility_editor_load: [
        "Could not load Home Assistant's visibility editor.",
        "N\xE3o foi poss\xEDvel carregar o editor de visibilidade do Home Assistant."
      ],
      invalid_config: [
        "Provide a valid card configuration.",
        "Informe uma configura\xE7\xE3o v\xE1lida para o card."
      ],
      invalid_entity: [
        (key) => `Provide a valid entity in ${key}.`,
        (key) => `Informe uma entidade v\xE1lida em ${key}.`
      ],
      invalid_list_entity: [
        (key) => `Each item in ${key} needs a valid entity.`,
        (key) => `Cada item em ${key} precisa de uma entidade v\xE1lida.`
      ],
      invalid_features: [
        "Provide a valid list in features.",
        "Informe uma lista v\xE1lida em features."
      ],
      invalid_control_type: [
        (kind) => `Invalid control type: ${kind}.`,
        (kind) => `Tipo de controle inv\xE1lido: ${kind}.`
      ],
      missing_state_entity: [
        "Choose an entity for the state.",
        "Escolha a entidade do estado."
      ],
      missing_control_entity: [
        "Choose an entity for the control.",
        "Escolha a entidade do controle."
      ],
      missing_native_feature: [
        "Add a native feature for the selected entity.",
        "Adicione um recurso nativo para a entidade selecionada."
      ],
      invalid_button_entity: [
        (entity) => `Use a button, scene, or script for ${entity}, or choose another control type.`,
        (entity) => `Use um bot\xE3o, cena ou script em ${entity}, ou escolha outro tipo de controle.`
      ],
      invalid_action: [
        "Provide the action in domain.action format.",
        "Informe a a\xE7\xE3o no formato dom\xEDnio.a\xE7\xE3o."
      ],
      invalid_control_data: [
        (entity) => `Data for control ${entity} must be an object.`,
        (entity) => `Os dados do controle ${entity} precisam ser um objeto.`
      ],
      invalid_visibility: [
        (entity) => `Provide a valid list in visibility for ${entity}.`,
        (entity) => `Informe uma lista v\xE1lida em visibility para ${entity}.`
      ],
      feature_support_unavailable: [
        "Could not verify supported features for the selected entity.",
        "N\xE3o foi poss\xEDvel verificar os recursos da entidade selecionada."
      ],
      unsupported_features: [
        (list) => `Remove features incompatible with this entity: ${list}.`,
        (list) => `Remova os recursos incompat\xEDveis com esta entidade: ${list}.`
      ],
      pending_replacement: [
        "Choose a feature for the new entity. The previous control stays on the card.",
        "Escolha um recurso para a nova entidade. O controle anterior continua no card."
      ]
    }
  };
  var buildLocale = (index) => Object.fromEntries(
    Object.entries(localeTable).map(([section, entries]) => [
      section,
      Object.fromEntries(Object.entries(entries).map(([key, values]) => [key, values[index]]))
    ])
  );
  var translations = { en: buildLocale(0), "pt-BR": buildLocale(1) };
  function resolveLanguage(hass) {
    const raw = hass?.locale?.language ?? hass?.language ?? (typeof document !== "undefined" ? document.documentElement?.lang : "") ?? "";
    return String(raw).toLowerCase().startsWith("pt") ? "pt-BR" : "en";
  }
  function getStrings(hassOrLang) {
    if (typeof hassOrLang !== "string") return translations[resolveLanguage(hassOrLang)];
    return translations[Object.hasOwn(translations, hassOrLang) ? hassOrLang : resolveLanguage()];
  }
  function localizeHa(hass, keys, fallback) {
    if (typeof hass?.localize !== "function") return fallback;
    for (const key of [keys].flat()) {
      const value = hass.localize(key);
      if (value && value !== key) return value;
    }
    return fallback;
  }
  var layoutLabels = {
    content: { en: "Content", "pt-BR": "Conte\xFAdo" },
    interactions: { en: "Interactions", "pt-BR": "Intera\xE7\xF5es" },
    content_layout: { en: "Content layout", "pt-BR": "Layout do conte\xFAdo" },
    features_position: { en: "Features position", "pt-BR": "Posi\xE7\xE3o das funcionalidades" },
    verticalHint: {
      en: "Always displayed at the bottom when vertical layout is enabled",
      "pt-BR": "Sempre exibida na parte inferior quando o layout vertical est\xE1 ativado"
    }
  };
  var haFieldKeys = {
    control_entity: "ui.panel.lovelace.editor.card.generic.entity",
    state_entity: "ui.panel.lovelace.editor.card.generic.entity",
    state_attribute: "ui.panel.lovelace.editor.card.generic.attribute",
    icon: "ui.panel.lovelace.editor.card.generic.icon",
    color: ["ui.panel.lovelace.editor.card.tile.color", "ui.panel.lovelace.editor.card.generic.color"],
    show_entity_picture: "ui.panel.lovelace.editor.card.tile.show_entity_picture",
    hide_state: "ui.panel.lovelace.editor.card.tile.hide_state",
    time_format: "ui.panel.lovelace.editor.card.generic.time_format",
    content_layout: "ui.panel.lovelace.editor.card.tile.content_layout",
    features_position: "ui.panel.lovelace.editor.card.tile.features_position",
    tap_action: ["ui.panel.lovelace.editor.card.tile.tap_action", "ui.panel.lovelace.editor.card.generic.tap_action"],
    hold_action: ["ui.panel.lovelace.editor.card.tile.hold_action", "ui.panel.lovelace.editor.card.generic.hold_action"],
    double_tap_action: ["ui.panel.lovelace.editor.card.tile.double_tap_action", "ui.panel.lovelace.editor.card.generic.double_tap_action"],
    icon_tap_action: "ui.panel.lovelace.editor.card.tile.icon_tap_action",
    icon_hold_action: "ui.panel.lovelace.editor.card.tile.icon_hold_action",
    icon_double_tap_action: "ui.panel.lovelace.editor.card.tile.icon_double_tap_action"
  };
  var haHelperKeys = {
    color: "ui.panel.lovelace.editor.card.tile.color_helper",
    tap_action: "ui.panel.lovelace.editor.card.tile.tap_action_description",
    hold_action: "ui.panel.lovelace.editor.card.tile.hold_action_description",
    double_tap_action: "ui.panel.lovelace.editor.card.tile.double_tap_action_description",
    icon_tap_action: "ui.panel.lovelace.editor.card.tile.icon_tap_action_description",
    icon_hold_action: "ui.panel.lovelace.editor.card.tile.icon_hold_action_description",
    icon_double_tap_action: "ui.panel.lovelace.editor.card.tile.icon_double_tap_action_description"
  };
  function localizedFieldLabel(name, hass, lang = resolveLanguage(hass)) {
    const { fields } = getStrings(lang);
    const fallback = Object.hasOwn(fields, name) ? fields[name] : layoutLabels[name]?.[lang];
    if (Object.hasOwn(haFieldKeys, name)) return localizeHa(hass, haFieldKeys[name], fallback);
    return fallback;
  }
  function localizedVisibilityLabel(count, hass, lang = resolveLanguage(hass)) {
    const { ui } = getStrings(lang);
    const base = localizeHa(hass, "ui.panel.lovelace.editor.edit_card.tab_visibility", ui.visibility);
    if (!count) return base;
    const rawLang = String(hass?.locale?.language ?? hass?.language ?? "").toLowerCase();
    if (!rawLang || rawLang.startsWith("en") || rawLang.startsWith("pt")) {
      return ui.visibility_count(count);
    }
    return `${base} (${count})`;
  }
  var layoutOptions = {
    content_layout: {
      horizontal: {
        label: { en: "Horizontal", "pt-BR": "Horizontal" },
        haLabel: "ui.panel.lovelace.editor.card.tile.content_layout_options.horizontal"
      },
      vertical: {
        label: { en: "Vertical", "pt-BR": "Vertical" },
        haLabel: "ui.panel.lovelace.editor.card.tile.content_layout_options.vertical"
      }
    },
    features_position: {
      bottom: {
        label: { en: "Bottom", "pt-BR": "Inferior" },
        haLabel: "ui.panel.lovelace.editor.card.tile.features_position_options.bottom",
        description: { en: "Displays all features stacked", "pt-BR": "Exibe todas as funcionalidades empilhadas" },
        haDescription: "ui.panel.lovelace.editor.card.tile.features_position_options.bottom_description"
      },
      inline: {
        label: { en: "Inline", "pt-BR": "Em linha" },
        haLabel: "ui.panel.lovelace.editor.card.tile.features_position_options.inline",
        description: {
          en: "Displays the first feature next to the title and the next ones below",
          "pt-BR": "Exibe a primeira funcionalidade ao lado do t\xEDtulo e as pr\xF3ximas abaixo"
        }
      }
    }
  };

  // src/config.ts
  var isEntityId = (value) => typeof value === "string" && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(value);
  var pressServices = {
    button: "press",
    input_button: "press",
    scene: "turn_on",
    script: "turn_on"
  };
  var validControlTypes = /* @__PURE__ */ new Set(["native", "button", "toggle", "more-info", "action"]);
  var nativeFeatureType = /^[a-z][a-z0-9-]*$/;
  function validateState(state, lang = resolveLanguage()) {
    if (!isEntityId(state?.entity)) {
      throw new Error(getStrings(lang).errors.missing_state_entity);
    }
  }
  function isRecord(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }
  function validateEntities(list, key, lang) {
    if (list !== void 0 && (!Array.isArray(list) || list.some((item) => !isEntityId(item?.entity)))) {
      throw new Error(getStrings(lang).errors.invalid_list_entity(key));
    }
  }
  function validateConfig(config, lang = resolveLanguage()) {
    const { errors } = getStrings(lang);
    if (!isRecord(config)) {
      throw new Error(errors.invalid_config);
    }
    for (const key of ["entity", "icon_entity", "title_entity", "more_info_entity"]) {
      if ((key === "entity" || config[key] != null && config[key] !== "") && !isEntityId(config[key])) {
        throw new Error(errors.invalid_entity(key));
      }
    }
    validateEntities(config.states, "states", lang);
    validateEntities(config.controls, "controls", lang);
    if (config.features != null && (!Array.isArray(config.features) || config.features.some((feature) => typeof feature?.type !== "string" || !feature.type.trim()))) {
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
    if (kind === "native" && (!Array.isArray(control.features) || !control.features.length || control.features.some((feature) => typeof feature?.type !== "string" || !nativeFeatureType.test(feature.type)))) {
      throw new Error(errors.missing_native_feature);
    }
    if (kind === "button" && !Object.hasOwn(pressServices, control.entity.split(".")[0])) {
      throw new Error(errors.invalid_button_entity(control.entity));
    }
    if (kind === "action" && !isEntityId(control.perform_action)) {
      throw new Error(errors.invalid_action);
    }
    if (control.data !== void 0 && !isRecord(control.data)) {
      throw new Error(errors.invalid_control_data(control.entity));
    }
    if (control.visibility !== void 0 && (!Array.isArray(control.visibility) || control.visibility.some((item) => !isRecord(item)))) {
      throw new Error(errors.invalid_visibility(control.entity));
    }
  }
  function sameConfig(previous, next) {
    if (previous === next) return true;
    if (!previous || !next || typeof previous !== "object" || typeof next !== "object" || Array.isArray(previous) !== Array.isArray(next)) return false;
    if (Array.isArray(previous) && previous.length !== next.length) return false;
    const keys = Object.keys(previous).filter((key) => previous[key] !== void 0);
    return keys.length === Object.keys(next).filter((key) => next[key] !== void 0).length && keys.every((key) => Object.hasOwn(next, key) && sameConfig(previous[key], next[key]));
  }
  function featurePosition(config) {
    if (config?.vertical) return "bottom";
    return config?.features_position ?? (config?.controls?.length ? "inline" : "bottom");
  }

  // src/editor/schema.ts
  var entitySelector = { entity: {} };
  var textSelector = { text: {} };
  var iconSelector = { icon: {} };
  var toggleIconDomains = /* @__PURE__ */ new Set([
    "automation",
    "button",
    "fan",
    "group",
    "humidifier",
    "input_boolean",
    "input_button",
    "light",
    "scene",
    "siren",
    "switch",
    "valve"
  ]);
  function defaultIconTapAction(entityId, services) {
    if (!entityId || !isEntityId(entityId)) return "more-info";
    const domain = entityId.split(".")[0];
    if (toggleIconDomains.has(domain) || services?.[domain]?.turn_on && services?.[domain]?.turn_off) {
      return "toggle";
    }
    return "none";
  }
  function layoutSelector(name, lang, disabledOption, hass) {
    const options = Object.entries(layoutOptions[name]).map(([value, entry]) => ({
      label: entry.haLabel ? localizeHa(hass, entry.haLabel, entry.label[lang]) : entry.label[lang],
      description: entry.haDescription ? localizeHa(hass, entry.haDescription, entry.description?.[lang]) : entry.description?.[lang],
      value,
      image: {
        src: `/static/images/form/tile_${name}_${value}.svg`,
        src_dark: `/static/images/form/tile_${name}_${value}_dark.svg`,
        flip_rtl: true
      },
      disabled: value === disabledOption
    }));
    return { name, required: true, selector: { select: { mode: "box", options } } };
  }
  function contentLayout(config) {
    return config.vertical ? "vertical" : "horizontal";
  }
  function contentFormData(config) {
    const data = { ...config, content_layout: contentLayout(config) };
    delete data.states;
    delete data.controls;
    for (const key of interactionKeys) delete data[key];
    return data;
  }
  var interactionKeys = [
    "more_info_entity",
    "tap_action",
    "hold_action",
    "double_tap_action",
    "icon_tap_action",
    "icon_hold_action",
    "icon_double_tap_action"
  ];
  function interactionsFormData(config) {
    const data = { entity: config.entity };
    if (config.icon_entity) data.icon_entity = config.icon_entity;
    for (const key of interactionKeys) {
      if (config[key] !== void 0) data[key] = config[key];
    }
    return data;
  }
  function contentSchema(config, hass, lang = resolveLanguage(hass)) {
    return [
      { name: "entity", selector: entitySelector, required: true },
      {
        name: "content",
        flatten: true,
        type: "expandable",
        title: localizeHa(hass, "ui.panel.lovelace.editor.card.generic.content", layoutLabels.content[lang]),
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
              { name: "hide_state", selector: { boolean: {} } }
            ]
          },
          {
            name: "time_format",
            visible: { field: "hide_state", operator: "not_eq", value: true },
            selector: { ui_time_format: {} }
          },
          layoutSelector("content_layout", lang, void 0, hass)
        ]
      }
    ];
  }
  function interactionsSchema(config, hass, lang = resolveLanguage(hass)) {
    const iconEntity = config.icon_entity || config.entity;
    const cardContext = { entity: config.more_info_entity ? "more_info_entity" : "entity" };
    const iconContext = { entity: config.icon_entity ? "icon_entity" : "entity" };
    return [
      {
        name: "interactions",
        flatten: true,
        type: "expandable",
        title: localizeHa(hass, "ui.panel.lovelace.editor.card.generic.interactions", layoutLabels.interactions[lang]),
        icon: "mdi:gesture-tap",
        schema: [
          { name: "more_info_entity", selector: entitySelector },
          { name: "tap_action", selector: { ui_action: { default_action: "more-info" } }, context: cardContext },
          { name: "", type: "divider" },
          {
            name: "icon_tap_action",
            selector: { ui_action: { default_action: defaultIconTapAction(iconEntity, hass?.services) } },
            context: iconContext
          },
          {
            name: "",
            type: "optional_actions",
            flatten: true,
            schema: ["hold_action", "icon_hold_action", "double_tap_action", "icon_double_tap_action"].map((name) => ({
              name,
              selector: { ui_action: { default_action: "none" } },
              context: name.startsWith("icon_") ? iconContext : cardContext
            }))
          }
        ]
      }
    ];
  }
  function stateSchema() {
    return [
      { name: "entity", selector: entitySelector, required: true },
      { name: "attribute", selector: { attribute: {} }, context: { filter_entity: "entity" } },
      { name: "label", selector: textSelector }
    ];
  }
  function controlSchema(kind, services, lang = resolveLanguage()) {
    if (kind === "native") return [
      { name: "entity", selector: entitySelector, required: true }
    ];
    const { ui } = getStrings(lang);
    let domains;
    if (kind === "button") domains = Object.keys(pressServices);
    if (kind === "toggle" && services) {
      domains = ["lock", ...Object.keys(services).filter((domain) => services[domain].turn_on && services[domain].turn_off)];
    }
    const presentation = [
      { name: "icon", selector: iconSelector },
      { name: "accessible_label", selector: textSelector }
    ];
    if (kind === "toggle") presentation.push(
      { name: "on_icon", selector: iconSelector },
      { name: "off_icon", selector: iconSelector }
    );
    const schema = [
      { name: "entity", selector: domains ? { entity: { filter: [{ domain: domains }] } } : entitySelector, required: true },
      { name: "label", selector: textSelector }
    ];
    if (kind === "action") schema.push({ name: "perform_action", selector: textSelector, required: true });
    if (kind === "action") presentation.push({ name: "data", selector: { object: {} } });
    schema.push({ name: "", type: "expandable", title: ui.advanced_options, schema: presentation });
    return schema;
  }

  // src/editor/templates.ts
  function requiredElement(root, selector) {
    const element = root.querySelector(selector);
    if (!(element instanceof HTMLElement)) throw new Error(`Missing template element: ${selector}`);
    return element;
  }
  function createEditorTemplates() {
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
    .states-body,
    .controls-body { display: flex; flex-direction: column; }
    .state-entries,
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
    .add-state,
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
    .state-detail,
    .control-detail { display: grid; gap: 16px; }
    .visibility-body { display: grid; gap: 8px; }
    .hint { color: var(--error-color, #db4437); font-size: 0.9em; }
  </style>
  <div class="main-view">
    <ha-form class="content"></ha-form>
    <div class="hint config-hint" role="status" hidden></div>
    <ha-expansion-panel class="states-panel" outlined>
      <ha-icon slot="leading-icon" icon="mdi:format-list-bulleted"></ha-icon>
      <h3 slot="header" class="states-heading"></h3>
      <div class="panel-content states-body">
        <ha-sortable class="states-sortable" handle-selector=".handle">
          <div class="state-entries"></div>
        </ha-sortable>
        <ha-button class="add-state" appearance="filled" size="s">
          <ha-icon slot="start" icon="mdi:plus" aria-hidden="true"></ha-icon>
          <span class="add-state-label"></span>
        </ha-button>
      </div>
    </ha-expansion-panel>
    <ha-form class="interactions"></ha-form>
    <ha-expansion-panel class="controls-panel" outlined>
      <ha-icon slot="leading-icon" icon="mdi:list-box"></ha-icon>
      <h3 slot="header" class="controls-heading"></h3>
      <div class="panel-content controls-body">
        <ha-sortable class="controls-sortable" handle-selector=".handle">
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
    const stateDetailTemplate = document.createElement("template");
    stateDetailTemplate.innerHTML = `
  <div class="state-detail">
    <ha-form></ha-form>
    <div class="hint" role="status" hidden></div>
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
    return { editorTemplate, rowTemplate, stateDetailTemplate, detailTemplate };
  }

  // src/editor/editor.ts
  var visibilityEditorLoader;
  function loadVisibilityEditor() {
    if (customElements.get("hui-card-visibility-editor")) return Promise.resolve(true);
    visibilityEditorLoader ??= (async () => {
      if (typeof window.loadCardHelpers !== "function") return false;
      const helpers = await window.loadCardHelpers();
      helpers.createCardElement({ type: "conditional", conditions: [], card: { type: "tile", entity: "sun.sun" } });
      await customElements.whenDefined("hui-conditional-card");
      const Conditional = customElements.get("hui-conditional-card");
      if (typeof Conditional?.getConfigElement === "function") await Conditional.getConfigElement();
      return Boolean(customElements.get("hui-card-visibility-editor"));
    })().catch(() => {
      visibilityEditorLoader = void 0;
      return false;
    });
    return visibilityEditorLoader;
  }
  function controlDraft(value, kind) {
    const control = { ...value, type: kind };
    delete control.row;
    if (Array.isArray(control.visibility) && !control.visibility.length) delete control.visibility;
    for (const key of Object.keys(control)) {
      if (control[key] === void 0 || control[key] === "") delete control[key];
    }
    return control;
  }
  function syncVisibilityEditor(editor, control) {
    if (editor.entityId !== control.entity) editor.entityId = control.entity;
    if (!sameConfig(editor.config?.visibility, control.visibility)) {
      editor.config = control.visibility?.length ? { visibility: control.visibility } : {};
    }
  }
  function syncFeatureEditor(picker, control) {
    if (picker.context.entity_id !== control.entity) picker.context = { entity_id: control.entity };
    const features = control.features ?? [];
    if (Array.isArray(features) && picker.features !== features) picker.features = features;
    return features;
  }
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
  function entityMetaChanged(entityId, previous, hass) {
    if (!entityId) return false;
    return previous?.states[entityId] !== hass?.states[entityId] || previous?.entities?.[entityId] !== hass?.entities?.[entityId];
  }
  function moveListEntry(entries, from, to) {
    const entry = entries[from];
    const target = entries[to];
    if (!entry || !target || from === to) return false;
    entries.splice(from, 1);
    entries.splice(to, 0, entry);
    if (to < from) target.row.before(entry.row);
    else target.row.after(entry.row);
    return true;
  }
  var editorTemplates;
  var MultiEntityTileEditor = class extends HTMLElement {
    get #templates() {
      editorTemplates ??= createEditorTemplates();
      return editorTemplates;
    }
    #hass;
    #lang = resolveLanguage();
    #config;
    #mainView;
    #subView;
    #backButton;
    #subTitle;
    #subBody;
    #statesPanel;
    #controlsPanel;
    #form;
    #interactionsForm;
    #featuresForm;
    #hint;
    #stateList;
    #stateEntries = [];
    #list;
    #entries = [];
    #editing = null;
    constructor() {
      super();
      const root = this.attachShadow({ mode: "open" });
      root.append(document.importNode(this.#templates.editorTemplate.content, true));
      this.#mainView = requiredElement(root, ".main-view");
      this.#subView = requiredElement(root, ".sub-view");
      this.#backButton = requiredElement(root, ".back-button");
      this.#subTitle = requiredElement(root, ".sub-title");
      this.#subBody = requiredElement(root, ".sub-body");
      this.#statesPanel = requiredElement(root, ".states-panel");
      this.#controlsPanel = requiredElement(root, ".controls-panel");
      this.#form = requiredElement(root, ".content");
      this.#interactionsForm = requiredElement(root, ".interactions");
      this.#featuresForm = requiredElement(root, ".features-form");
      this.#hint = requiredElement(root, ".config-hint");
      this.#form.schema = [];
      this.#interactionsForm.schema = [];
      this.#featuresForm.schema = [];
      this.#stateList = requiredElement(root, ".state-entries");
      this.#list = requiredElement(root, ".entries");
      requiredElement(root, ".states-sortable").addEventListener("item-moved", (event) => {
        event.stopPropagation();
        const { oldIndex, newIndex } = event.detail;
        queueMicrotask(() => this.#moveState(oldIndex, newIndex));
      });
      requiredElement(root, ".controls-sortable").addEventListener("item-moved", (event) => {
        event.stopPropagation();
        const { oldIndex, newIndex } = event.detail;
        queueMicrotask(() => this.#moveControl(oldIndex, newIndex));
      });
      const computeLabel = ({ name }) => localizedFieldLabel(name, this.#hass, this.#lang);
      const computeHelper = ({ name }) => Object.hasOwn(haHelperKeys, name) ? localizeHa(this.#hass, haHelperKeys[name], void 0) : void 0;
      this.#form.computeLabel = computeLabel;
      this.#form.computeHelper = computeHelper;
      this.#form.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        if (!this.#config) return;
        const { content_layout: layout, ...config } = event.detail.value;
        if ((layout === "horizontal" || layout === "vertical") && layout !== contentLayout(config)) {
          config.vertical = layout === "vertical";
        }
        if (!Object.hasOwn(config, "states")) config.states = this.#config.states;
        for (const key of interactionKeys) {
          if (this.#config[key] === void 0) delete config[key];
          else config[key] = this.#config[key];
        }
        config.controls = this.#config.controls;
        config.features_position = this.#config.features_position;
        this.#publish(config);
      });
      this.#interactionsForm.computeLabel = computeLabel;
      this.#interactionsForm.computeHelper = computeHelper;
      this.#interactionsForm.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        if (!this.#config) return;
        const next = { ...this.#config };
        for (const key of interactionKeys) {
          const value = event.detail.value?.[key];
          if (value === void 0 || value === "") delete next[key];
          else next[key] = value;
        }
        this.#publish(next, { preserveFormDraft: !this.#hint.hidden });
      });
      this.#featuresForm.computeLabel = ({ name }) => name === "features_position" ? localizedFieldLabel(name, this.#hass, this.#lang) : void 0;
      this.#featuresForm.computeHelper = ({ name }) => name === "features_position" && this.#config?.vertical ? localizeHa(
        this.#hass,
        "ui.panel.lovelace.editor.card.tile.features_position_helper_vertical",
        layoutLabels.verticalHint[this.#lang]
      ) : void 0;
      this.#featuresForm.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        if (!this.#config || this.#config.vertical) return;
        const nextPosition = event.detail.value?.features_position;
        if (nextPosition !== "bottom" && nextPosition !== "inline") return;
        if (nextPosition === featurePosition(this.#config)) return;
        this.#publish({ ...this.#config, features_position: nextPosition }, { preserveFormDraft: !this.#hint.hidden });
      });
      requiredElement(root, ".add-state").addEventListener("click", () => {
        if (!this.#config) return;
        const entry = this.#appendState({ entity: this.#config.entity });
        this.#publishStates();
        this.#openEntry(entry);
      });
      requiredElement(root, ".add-control").addEventListener("click", () => {
        if (!this.#config) return;
        const entry = this.#appendControl();
        this.#syncFeaturesForm();
        this.#openEntry(entry);
      });
      this.#backButton.addEventListener("click", () => this.#closeEntry({ restoreFocus: true }));
      this.#applyLanguage();
    }
    #applyLanguage() {
      const { ui } = getStrings(this.#lang);
      const root = this.shadowRoot;
      this.#statesPanel.setAttribute("aria-label", ui.states_heading);
      requiredElement(root, ".states-heading").textContent = ui.states_heading;
      requiredElement(root, ".add-state-label").textContent = ui.add_state;
      this.#controlsPanel.setAttribute("aria-label", ui.controls_heading);
      requiredElement(root, ".controls-heading").textContent = ui.controls_heading;
      requiredElement(root, ".add-control-label").textContent = ui.add_control;
      this.#backButton.label = localizeHa(this.#hass, "ui.common.back", ui.back);
      if (this.#config) {
        this.#form.schema = contentSchema(this.#config, this.#hass, this.#lang);
        this.#interactionsForm.schema = interactionsSchema(this.#config, this.#hass, this.#lang);
      }
      this.#syncStatesPanel();
      this.#syncFeaturesForm();
      for (const entry of this.#stateEntries) {
        this.#localizeRowChrome(entry);
        entry.form.schema = stateSchema();
        this.#describeState(entry, entry.form.data);
      }
      for (const entry of this.#entries) {
        this.#localizeRowChrome(entry);
        entry.form.schema = controlSchema(entry.kind, this.#hass?.services, this.#lang);
        if (entry.featureEditor) entry.featureEditor.label = ui.tile_features;
        this.#describe(entry, entry.form.data);
      }
    }
    #localizeRowChrome(entry) {
      const { scope } = entry;
      const { ui } = getStrings(this.#lang);
      const handle = requiredElement(entry.row, ".handle");
      handle.setAttribute("aria-label", scope === "state" ? ui.reorder_state : ui.reorder_control);
      handle.title = ui.reorder_control_title;
      requiredElement(entry.row, '[data-action="edit"]').label = scope === "state" ? ui.edit_state : ui.edit_control;
      requiredElement(entry.row, '[data-action="remove"]').label = localizeHa(this.#hass, "ui.common.remove", ui.remove);
    }
    #syncStatesPanel() {
      this.#statesPanel.hidden = Boolean(this.#config?.hide_state);
    }
    #syncFeaturesForm() {
      const hasItems = this.#entries.length > 0 || (this.#config?.features?.length ?? 0) > 0 || Boolean(this.#config?.features_position);
      this.#featuresForm.hidden = !hasItems;
      if (!this.#config) return;
      const disabledOption = this.#config.vertical ? "inline" : void 0;
      this.#featuresForm.schema = [layoutSelector("features_position", this.#lang, disabledOption, this.#hass)];
      this.#featuresForm.data = { entity: this.#config.entity, features_position: featurePosition(this.#config) };
    }
    #openEntry(entry) {
      this.#editing = entry;
      this.#subBody.replaceChildren(entry.detail);
      this.#mainView.hidden = true;
      this.#subView.hidden = false;
      if (entry.scope === "control") this.#describe(entry, entry.form.data);
      else this.#describeState(entry, entry.form.data);
      this.#backButton.focus();
    }
    #closeEntry({ restoreFocus = false } = {}) {
      const previous = this.#editing;
      this.#editing = null;
      this.#subView.hidden = true;
      this.#subBody.replaceChildren();
      this.#mainView.hidden = false;
      if (!previous) return;
      const isState = previous.scope === "state";
      const panel = isState ? this.#statesPanel : this.#controlsPanel;
      const list = isState ? this.#stateEntries : this.#entries;
      panel.expanded = true;
      if (restoreFocus && list.includes(previous)) {
        requiredElement(previous.row, '[data-action="edit"]').focus();
      }
    }
    setConfig(config) {
      if (this.#config && sameConfig(config, this.#config)) return;
      validateConfig(config, this.#lang);
      const keepStates = sameConfig(config.states, this.#config?.states);
      const keepEntries = sameConfig(config.controls, this.#config?.controls);
      this.#config = structuredClone(config);
      this.#form.schema = contentSchema(config, this.#hass, this.#lang);
      this.#form.data = contentFormData(config);
      this.#interactionsForm.schema = interactionsSchema(config, this.#hass, this.#lang);
      this.#interactionsForm.data = interactionsFormData(config);
      this.#hint.hidden = true;
      if (!keepStates) {
        if (this.#editing?.scope === "state") this.#closeEntry();
        this.#stateList.replaceChildren();
        this.#stateEntries = [];
        for (const state of config.states ?? []) this.#appendState(state);
      }
      if (!keepEntries) {
        if (this.#editing?.scope === "control") this.#closeEntry();
        this.#list.replaceChildren();
        this.#entries = [];
        for (const control of config.controls ?? []) this.#appendControl(control);
      }
      this.#syncStatesPanel();
      this.#syncFeaturesForm();
    }
    set hass(hass) {
      const previous = this.#hass;
      this.#hass = hass;
      const nextLang = resolveLanguage(hass);
      const langChanged = nextLang !== this.#lang;
      const localizeChanged = previous?.localize !== hass?.localize;
      const servicesChanged = previous?.services !== hass?.services;
      this.#lang = nextLang;
      this.#form.hass = hass;
      this.#interactionsForm.hass = hass;
      this.#featuresForm.hass = hass;
      const refreshed = langChanged || localizeChanged;
      if (refreshed) this.#applyLanguage();
      else if (servicesChanged && this.#config) {
        this.#interactionsForm.schema = interactionsSchema(this.#config, this.#hass, this.#lang);
      }
      this.#syncStatesHass(previous, hass, refreshed);
      this.#syncControlsHass(previous, hass, refreshed, servicesChanged);
    }
    #syncStatesHass(previous, hass, refreshed) {
      for (const entry of this.#stateEntries) {
        entry.form.hass = hass;
        if (!refreshed && entityMetaChanged(entry.form.data.entity, previous, hass)) {
          this.#describeState(entry, entry.form.data);
        }
      }
    }
    #syncControlsHass(previous, hass, refreshed, servicesChanged) {
      for (const entry of this.#entries) {
        entry.form.hass = hass;
        if (entry.featureEditor) entry.featureEditor.hass = hass;
        if (entry.visibilityEditor) entry.visibilityEditor.hass = hass;
        if (!refreshed && entry.kind === "toggle" && servicesChanged) {
          entry.form.schema = controlSchema(entry.kind, hass?.services, this.#lang);
        }
        if (!refreshed && entityMetaChanged(entry.form.data.entity, previous, hass)) {
          this.#describe(entry, entry.form.data);
        }
      }
    }
    #bindRowActions(entry, { entries, list, move, onRemove }) {
      const { row } = entry;
      this.#localizeRowChrome(entry);
      const handle = requiredElement(row, ".handle");
      handle.addEventListener("click", (event) => event.preventDefault());
      handle.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        const index = entries.indexOf(entry);
        move(index, index + (event.key === "ArrowUp" ? -1 : 1));
        handle.focus();
      });
      requiredElement(row, '[data-action="edit"]').addEventListener("click", () => this.#openEntry(entry));
      requiredElement(row, '[data-action="remove"]').addEventListener("click", () => {
        row.remove();
        entries.splice(entries.indexOf(entry), 1);
        if (this.#editing === entry) this.#closeEntry();
        onRemove();
      });
      entries.push(entry);
      list.append(row);
    }
    #appendState(config) {
      const row = document.importNode(this.#templates.rowTemplate.content.firstElementChild, true);
      const detail = document.importNode(this.#templates.stateDetailTemplate.content.firstElementChild, true);
      const form = requiredElement(detail, "ha-form");
      const entry = { scope: "state", row, detail, form, committed: { ...config } };
      form.hass = this.#hass;
      form.schema = stateSchema();
      form.data = { ...config };
      form.computeLabel = ({ name }) => {
        if (name === "entity") return localizedFieldLabel("state_entity", this.#hass, this.#lang);
        if (name === "attribute") return localizedFieldLabel("state_attribute", this.#hass, this.#lang);
        if (name === "label") return getStrings(this.#lang).ui.state_label;
        return void 0;
      };
      form.computeHelper = ({ name }) => name === "attribute" ? getStrings(this.#lang).ui.state_attribute_helper : void 0;
      form.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        this.#updateStateEntry(entry, event.detail.value);
      });
      this.#bindRowActions(entry, {
        entries: this.#stateEntries,
        list: this.#stateList,
        move: (from, to) => this.#moveState(from, to),
        onRemove: () => {
          if (entry.committed) this.#publishStates();
        }
      });
      this.#describeState(entry, config);
      return entry;
    }
    #describeState(entry, config) {
      const { ui } = getStrings(this.#lang);
      const obj = config.entity && this.#hass?.states[config.entity];
      const name = obj ? this.#hass.formatEntityName(obj) : config.entity;
      const title = name || config.label || ui.edit_state;
      requiredElement(entry.row, ".feature-title").textContent = title;
      if (this.#editing === entry) {
        this.#subTitle.textContent = title;
      }
      const description = [config.label, config.attribute].filter(Boolean).join(" \xB7 ");
      const secondary = requiredElement(entry.row, ".secondary");
      secondary.textContent = description;
      secondary.hidden = !description;
    }
    #updateStateEntry(entry, value) {
      if (!this.#stateEntries.includes(entry)) return;
      const state = { ...value };
      for (const key of Object.keys(state)) {
        if (state[key] === void 0 || state[key] === "") delete state[key];
      }
      const hint = requiredElement(entry.detail, ".hint");
      entry.form.data = state;
      this.#describeState(entry, state);
      try {
        validateState(state, this.#lang);
      } catch (error) {
        hint.textContent = error instanceof Error ? error.message : String(error);
        hint.hidden = false;
        return;
      }
      hint.hidden = true;
      entry.committed = state;
      this.#publishStates();
    }
    #moveState(from, to) {
      if (moveListEntry(this.#stateEntries, from, to)) this.#publishStates();
    }
    #publishStates() {
      const states = this.#stateEntries.flatMap(({ committed }) => committed ? [{ ...committed }] : []);
      this.#publish({ ...this.#config, states }, { preserveFormDraft: !this.#hint.hidden });
    }
    #appendControl(committed) {
      const row = document.importNode(this.#templates.rowTemplate.content.firstElementChild, true);
      const detail = document.importNode(this.#templates.detailTemplate.content.firstElementChild, true);
      const form = requiredElement(detail, "ha-form");
      const kind = committed ? committed.type || "button" : "native";
      const config = committed ?? { type: kind, entity: this.#config.entity };
      const entry = { scope: "control", row, detail, form, kind, committed };
      form.hass = this.#hass;
      form.schema = controlSchema(kind, this.#hass?.services, this.#lang);
      form.data = { ...config };
      form.computeLabel = ({ name }) => localizedFieldLabel(name === "entity" ? "control_entity" : name, this.#hass, this.#lang);
      form.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        this.#updateEntry(entry, event.detail.value);
      });
      if (kind === "native") this.#attachFeatureEditor(entry, config);
      const visibilityPanel = requiredElement(detail, ".visibility");
      visibilityPanel.addEventListener("expanded-will-change", (event) => {
        if (event.detail.expanded) {
          this.#attachVisibilityEditor(entry).catch(() => this.#showVisibilityEditorError(entry));
        }
      });
      this.#bindRowActions(entry, {
        entries: this.#entries,
        list: this.#list,
        move: (from, to) => this.#moveControl(from, to),
        onRemove: () => {
          this.#syncFeaturesForm();
          if (entry.committed) this.#publishControls();
        }
      });
      this.#describe(entry, config);
      return entry;
    }
    async #attachVisibilityEditor(entry) {
      if (entry.visibilityEditor || entry.loadingVisibility) return;
      entry.loadingVisibility = true;
      const ready = await loadVisibilityEditor();
      entry.loadingVisibility = false;
      if (!this.#entries.includes(entry) || entry.visibilityEditor) return;
      if (!ready) {
        this.#showVisibilityEditorError(entry);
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
      requiredElement(entry.detail, ".visibility-body").replaceChildren(editor);
    }
    #showVisibilityEditorError(entry) {
      const hint = document.createElement("div");
      hint.className = "hint";
      hint.textContent = getStrings(this.#lang).errors.visibility_editor_load;
      requiredElement(entry.detail, ".visibility-body").replaceChildren(hint);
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
            }
          }
        }));
      });
    }
    #describe(entry, config) {
      const { controls, ui } = getStrings(this.#lang);
      const { row, detail, kind } = entry;
      const obj = config.entity && this.#hass?.states[config.entity];
      const name = obj ? this.#hass.formatEntityName(obj) : config.entity;
      const label = config.accessible_label || config.label || name;
      requiredElement(row, ".feature-title").textContent = label || controls[kind];
      if (this.#editing === entry) {
        this.#subTitle.textContent = label || ui.edit_control;
      }
      const features = (Array.isArray(config.features) ? config.features : []).map((feature) => feature?.type).filter(Boolean).map((type) => localizeHa(this.#hass, `ui.panel.lovelace.editor.features.types.${type}.label`, type));
      const count = config.visibility?.length ?? 0;
      const fallback = kind === "native" ? ui.no_features_selected : controls[kind];
      const base = features?.length ? features.join(", ") : fallback;
      const description = count ? `${base} \xB7 ${ui.conditional}` : base;
      const secondary = requiredElement(row, ".secondary");
      secondary.textContent = label ? description : "";
      secondary.hidden = !label || !description;
      requiredElement(detail, ".visibility-summary").textContent = localizedVisibilityLabel(count, this.#hass, this.#lang);
    }
    #clearFeatures(entry, entity, hint) {
      hint.hidden = true;
      if (!entry.committed) return;
      if (entity !== entry.committed.entity) {
        hint.textContent = getStrings(this.#lang).errors.pending_replacement;
        hint.hidden = false;
        return;
      }
      entry.committed = void 0;
      this.#publishControls();
    }
    #updateEntry(entry, value) {
      if (!this.#entries.includes(entry)) return;
      const control = controlDraft(value, entry.kind);
      const hint = requiredElement(entry.detail, ".hint");
      entry.form.data = control;
      this.#describe(entry, control);
      if (entry.visibilityEditor) syncVisibilityEditor(entry.visibilityEditor, control);
      if (entry.featureEditor) {
        const features = syncFeatureEditor(entry.featureEditor, control);
        if (isEntityId(control.entity) && Array.isArray(features) && !features.length) {
          this.#clearFeatures(entry, control.entity, hint);
          return;
        }
      }
      try {
        validateControl(control, this.#lang);
        if (control.type === "native" && entry.featureEditor && (entry.committed?.type !== "native" || control.entity !== entry.committed.entity || !sameConfig(control.features, entry.committed.features))) {
          validateFeatureSupport(entry.featureEditor, control, this.#lang);
        }
      } catch (error) {
        hint.textContent = error instanceof Error ? error.message : String(error);
        hint.hidden = false;
        return;
      }
      hint.hidden = true;
      entry.committed = control;
      this.#publishControls();
    }
    #moveControl(from, to) {
      if (moveListEntry(this.#entries, from, to)) this.#publishControls();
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
        if (config[key] === void 0) delete config[key];
      }
      try {
        validateConfig(config, this.#lang);
      } catch (error) {
        this.#hint.textContent = error instanceof Error ? error.message : String(error);
        this.#hint.hidden = false;
        return;
      }
      if (config.entity !== this.#config.entity || config.icon_entity !== this.#config.icon_entity || config.more_info_entity !== this.#config.more_info_entity) {
        this.#interactionsForm.schema = interactionsSchema(config, this.#hass, this.#lang);
      }
      this.#interactionsForm.data = interactionsFormData(config);
      if (!preserveFormDraft) {
        this.#hint.hidden = true;
        if (config.entity !== this.#config.entity || config.title_entity !== this.#config.title_entity || config.icon_entity !== this.#config.icon_entity) {
          this.#form.schema = contentSchema(config, this.#hass, this.#lang);
        }
        this.#form.data = contentFormData(config);
      }
      this.#config = structuredClone(config);
      this.#syncStatesPanel();
      this.#syncFeaturesForm();
      this.dispatchEvent(new CustomEvent("config-changed", {
        bubbles: true,
        composed: true,
        detail: { config }
      }));
    }
  };

  // src/tags.ts
  var tag = "multi-entity-tile";
  var rendererTag = `${tag}-renderer`;
  var featureTag = `${tag}-feature`;
  var visibilityTag = `${tag}-visibility`;
  var editorTag = `${tag}-editor`;

  // src/runtime/feature.ts
  var pendingLegacyActions = /* @__PURE__ */ new WeakMap();
  function toggleService(domain, state) {
    if (domain === "lock") {
      if (state === "locked") return ["lock", "unlock"];
      if (state === "unlocked") return ["lock", "lock"];
    } else {
      if (state === "on") return [domain, "turn_off"];
      if (state === "off") return [domain, "turn_on"];
    }
  }
  function serviceFor(control, stateObj) {
    if (!stateObj || stateObj.state === "unavailable") return;
    const domain = control.entity.split(".")[0];
    if (!control.type || control.type === "button") return [domain, pressServices[domain]];
    if (control.type === "action") return control.perform_action.split(".");
    if (control.type === "toggle") return toggleService(domain, stateObj.state);
  }
  function entityFeature(entity, feature, control) {
    return { type: `custom:${featureTag}`, entity, feature, control };
  }
  var MultiEntityFeature = class extends HTMLElement {
    #config;
    #widget;
    #hass;
    #color;
    #position;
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
        const control = config.control;
        widget.addEventListener("click", () => this.#runLegacy(widget, control));
        if (pendingLegacyActions.has(control)) {
          pendingLegacyActions.set(control, () => this.#updateLegacy(widget, control));
        }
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
      const glyph = item.type === "toggle" && (active ? item.on_icon : item.off_icon) || item.icon;
      widget.label = item.accessible_label || item.label || name;
      widget.disabled = pendingLegacyActions.has(item) || !state || item.type !== "more-info" && (state.state === "unavailable" || !serviceFor(item, state));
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
          bubbles: true,
          composed: true,
          detail: { entityId: item.entity }
        }));
        return;
      }
      const action = serviceFor(item, this.#hass?.states[item.entity]);
      if (!action) return;
      const [domain, service] = action;
      pendingLegacyActions.set(item, () => this.#updateLegacy(widget, item));
      widget.disabled = true;
      try {
        await this.#hass.callService(domain, service, item.data ?? {}, { entity_id: item.entity });
      } catch {
      } finally {
        const refresh = pendingLegacyActions.get(item);
        pendingLegacyActions.delete(item);
        refresh();
      }
    }
  };

  // src/runtime/tile-renderer.ts
  var inlineColumns = 3;
  function defaultStateSources(config, iconEntity) {
    if (iconEntity === config.entity) return;
    if (config.state_content === void 0) return [{ entity: config.entity }];
    return [config.state_content].flat().map((attribute) => ({ entity: config.entity, attribute }));
  }
  function configureStates(tile, sources) {
    if (sources === void 0) return;
    const nativeState = sources.length > 0 && sources.every(({ entity, label }) => entity === tile.entity && !label) && (sources.length === 1 || sources.every(({ attribute }) => attribute));
    const alternateStates = !tile.hide_state && !nativeState ? sources : void 0;
    tile.hide_state ||= !nativeState;
    if (nativeState) {
      const content = sources.map(({ attribute }) => attribute).filter((value) => Boolean(value));
      tile.state_content = content.length ? content : void 0;
    }
    return alternateStates;
  }
  function configureMoreInfo(tile, options, moreInfoEntity) {
    const target = moreInfoEntity || (tile.entity !== options.entity ? options.entity : void 0);
    if (!target) return;
    if (!options.tap_action) tile.tap_action = { action: "more-info", entity: target };
    for (const actionKey of ["tap_action", "hold_action", "double_tap_action"]) {
      const action = tile[actionKey];
      if (action?.action === "more-info" && !action.entity) {
        tile[actionKey] = { ...action, entity: target };
      }
    }
  }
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
          return layout.inline.length && layout.below.length >= inlineColumns ? { ...layout, columns: inlineColumns } : layout;
        };
        this._featureRows = (config) => {
          const { below, columns } = this._featureLayout(config);
          return Math.ceil(below.length / Math.max(columns, 1));
        };
      }
      configure(config) {
        const { controls = [], states, title_entity, icon_entity, more_info_entity, ...options } = config;
        const iconEntity = icon_entity || config.entity;
        const stateSources = states ?? defaultStateSources(config, iconEntity);
        const features = (config.features ?? []).map((feature) => iconEntity === config.entity ? feature : entityFeature(config.entity, feature));
        for (const control of controls) {
          if (control.type === "native") {
            features.push(...control.features.map((feature) => entityFeature(control.entity, feature)));
          } else {
            features.push(entityFeature(control.entity, void 0, control));
          }
        }
        const nativeConfig = {
          ...options,
          type: "tile",
          entity: iconEntity,
          features,
          features_position: featurePosition(config)
        };
        const alternateStates = configureStates(nativeConfig, stateSources);
        configureMoreInfo(nativeConfig, options, more_info_entity);
        super.setConfig(nativeConfig);
        this.#sources = {
          title_entity: title_entity || config.entity,
          name: config.name,
          time_format: config.time_format,
          alternateStates
        };
      }
      willUpdate(changed) {
        const config = this.#sources;
        if (this.hass && this._config && config && config.title_entity !== this._config.entity) {
          const state = this.hass.states[config.title_entity];
          const fallback = typeof config.name === "string" ? config.name : config.title_entity;
          this._config.name = state ? this.hass.formatEntityName(state, config.name) : fallback;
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
          const columns = features.columns === inlineColumns ? `repeat(${inlineColumns}, minmax(0px, 1fr))` : "";
          if (features.style.gridTemplateColumns !== columns) features.style.gridTemplateColumns = columns;
        }
        const sources = this.#sources?.alternateStates;
        const info = this.renderRoot.querySelector("ha-tile-info");
        if (!info || !sources?.length || !this.hass) return;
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
            if (index) content.append(" \xB7 ");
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

  // src/visibility/dependencies.ts
  var locationIdsByStates = /* @__PURE__ */ new WeakMap();
  function locationIds(states) {
    let ids = locationIdsByStates.get(states);
    if (!ids) {
      ids = { people: [], zones: [] };
      for (const id of Object.keys(states)) {
        if (id.startsWith("person.")) ids.people.push(id);
        else if (id.startsWith("zone.")) ids.zones.push(id);
      }
      locationIdsByStates.set(states, ids);
    }
    return ids;
  }
  function isEntityReference(value) {
    return isEntityId(value) && Number.isNaN(Number(value));
  }
  function trackLocationTarget(item, entities) {
    const target = item.target;
    if (!target || typeof target !== "object") return false;
    for (const id of [target.entity_id].flat()) {
      if (isEntityId(id) && id.startsWith("zone.")) entities.add(id);
    }
    return item.match_mode === "active_zone" || ["area_id", "label_id", "floor_id", "device_id"].some((key) => target[key] != null);
  }
  function* visibilityNodes(list, native) {
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      yield item;
      if (Array.isArray(item.conditions)) yield* visibilityNodes(item.conditions, native);
      else if (native && item.conditions) yield* visibilityNodes([item.conditions], native);
    }
  }
  function trackEntityReferences(item, native, entities) {
    const refs = [item.entity_id, item.entity, item.zone].flat().filter(isEntityId);
    for (const id of refs) entities.add(id);
    const legacy = native && !("condition" in item) && ("state" in item || "state_not" in item);
    const comparison = legacy || native && item.condition === "state" && !("entity_id" in item) ? item.state ?? item.state_not : void 0;
    for (const value of [item.above, item.below, comparison].flat()) {
      if (isEntityReference(value)) entities.add(value);
    }
    return !refs.length && (legacy || item.condition === "state" || item.condition === "numeric_state");
  }
  function collectVisibilityMeta(conditions, fallbackEntity, native) {
    const entities = /* @__PURE__ */ new Set();
    let hasLocation = false;
    let trackAllZones = false;
    let entity;
    for (const item of visibilityNodes(conditions, native)) {
      if (item.condition === "location") {
        hasLocation = true;
        if (native && trackLocationTarget(item, entities)) trackAllZones = true;
      }
      if (item.condition === "sun") entities.add("sun.sun");
      if (trackEntityReferences(item, native, entities)) entity = fallbackEntity;
    }
    if (entity) entities.add(entity);
    return { dependencies: { entityIds: [...entities], hasLocation, trackAllZones }, entity };
  }
  function visibilityEntitiesChanged(dependencies, previous, hass) {
    const changed = (id) => hass.states[id] !== previous.states[id];
    if (dependencies.entityIds.some(changed)) return true;
    if (!dependencies.hasLocation) return false;
    const next = locationIds(hass.states);
    const last = locationIds(previous.states);
    return next.people.length !== last.people.length || next.people.some(changed) || dependencies.trackAllZones && (next.zones.length !== last.zones.length || next.zones.some(changed));
  }

  // src/visibility/observer.ts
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
  function evaluateGroup(items, mode, evaluate) {
    if (!Array.isArray(items) || !items.length) return void 0;
    const decisive = mode === "or";
    let unknown = false;
    for (const item of items) {
      const result = evaluate(item);
      if (result === decisive) return decisive;
      if (result === void 0) unknown = true;
    }
    return unknown ? void 0 : !decisive;
  }
  function conditionEntities(condition, contextEntity) {
    if (condition.entity_id === null || condition.entity === null) return void 0;
    const ids = condition.entity_id ?? condition.entity ?? contextEntity;
    const list = Array.isArray(ids) ? ids : [ids];
    return list.every(isEntityId) ? list : void 0;
  }
  function evaluateStateCondition(condition, hass, contextEntity) {
    const positive = condition.state !== void 0;
    const expected = positive ? condition.state : condition.state_not;
    const values = Array.isArray(expected) ? expected : [expected];
    if (!values.length || !values.every((value) => typeof value === "string")) return void 0;
    return evaluateGroup(conditionEntities(condition, contextEntity), "and", (id) => {
      const current = hass.states[id]?.state;
      if (current === void 0) return void 0;
      return positive ? values.includes(current) : !values.includes(current);
    });
  }
  function finiteNumber(value) {
    if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return void 0;
    const number = Number(value);
    return Number.isFinite(number) ? number : void 0;
  }
  function evaluateNumericCondition(condition, hass, contextEntity) {
    if (condition.above === void 0 && condition.below === void 0) return void 0;
    const bound = (limit) => finiteNumber(isEntityReference(limit) ? hass.states[limit]?.state : limit);
    const above = condition.above === void 0 ? -Infinity : bound(condition.above);
    const below = condition.below === void 0 ? Infinity : bound(condition.below);
    if (above === void 0 || below === void 0) return void 0;
    return evaluateGroup(conditionEntities(condition, contextEntity), "and", (id) => {
      const value = finiteNumber(hass.states[id]?.state);
      return value === void 0 ? void 0 : value > above && value < below;
    });
  }
  function evaluateFallbackCondition(condition, hass, contextEntity) {
    if (!condition || typeof condition !== "object") return void 0;
    switch (condition.condition) {
      case "state":
        return evaluateStateCondition(condition, hass, contextEntity);
      case "numeric_state":
        return evaluateNumericCondition(condition, hass, contextEntity);
      case "user":
        if (!hass.user?.id || !Array.isArray(condition.users) || !condition.users.length || !condition.users.every((id) => typeof id === "string" && id)) return void 0;
        return condition.users.includes(hass.user.id);
      case "screen":
        return typeof condition.media_query === "string" && condition.media_query.trim() && typeof window.matchMedia === "function" ? window.matchMedia(condition.media_query).matches : void 0;
      case "and":
      case "or":
      case "not": {
        if (!Array.isArray(condition.conditions)) return void 0;
        const mode = condition.condition === "and" ? "and" : "or";
        const result = evaluateGroup(condition.conditions, mode, (item) => evaluateFallbackCondition(item, hass, contextEntity));
        return condition.condition === "not" && result !== void 0 ? !result : result;
      }
      default:
        return void 0;
    }
  }
  function registerVisibilityObserver() {
    const registered = customElements.get(visibilityTag);
    if (registered) return typeof registered.prototype._conditionsVisible === "function";
    const HuiCard = customElements.get("hui-card");
    const Mixin = HuiCard && Object.getPrototypeOf(HuiCard);
    if (typeof Mixin?.prototype?._conditionsVisible === "function" && typeof Mixin?.prototype?.setupConditionalListeners === "function") {
      customElements.define(visibilityTag, class extends Mixin {
        #hass;
        onChange;
        #last;
        createRenderRoot() {
          return this;
        }
        connectedCallback() {
          super.connectedCallback();
          this._updateVisibility();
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
          this.onChange?.(next);
        }
      });
      return true;
    }
    customElements.define(visibilityTag, class extends HTMLElement {
      #hass;
      #visibility;
      #entityId;
      onChange;
      #last;
      #cleanups = [];
      connectedCallback() {
        this.#bindMedia();
        this.#notify();
      }
      disconnectedCallback() {
        this.#unbindMedia();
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
        if (!this.#visibility?.length) return true;
        const hass = this.#hass;
        return !!hass && this.#visibility.every((item) => evaluateFallbackCondition(item, hass, this.#entityId) === true);
      }
      #bindMedia() {
        this.#unbindMedia();
        if (typeof window.matchMedia !== "function") return;
        const queries = /* @__PURE__ */ new Set();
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
        this.onChange?.(next);
      }
    });
    return false;
  }

  // src/multi-entity-tile.ts
  var nativeTile;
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
        nativeTile = void 0;
        throw error;
      });
    }
    return nativeTile;
  }
  var commonHassKeys = [
    "locale",
    "language",
    "localize",
    "entities",
    "devices",
    "areas",
    "floors",
    "services",
    "config",
    "user",
    "connected",
    "themes",
    "connection"
  ];
  var MultiEntityTile = class extends HTMLElement {
    #config;
    #hass;
    #tile;
    #preview = false;
    #layout;
    #entityIds = [];
    #observers = [];
    #visibilityByIndex = [];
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
      if (snapshot.controls) snapshot.controls = snapshot.controls.map((control) => ({ ...control }));
      this.#config = snapshot;
      this.#setupVisibilityObservers();
      if (this.#tile) this.#mountTile();
    }
    #setupVisibilityObservers() {
      for (const { element } of this.#observers) {
        element.onChange = void 0;
        element.remove();
      }
      this.#visibilityDirty = false;
      this.#observers = [];
      this.#visibilityByIndex = (this.#config?.controls ?? []).map(() => true);
      const grouped = /* @__PURE__ */ new Map();
      let native;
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
        this.shadowRoot.append(element);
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
      return this.#visibilityByIndex.map((visible) => this.#preview || visible !== false ? "1" : "0").join("");
    }
    #scheduleVisibilityRefresh() {
      if (this.#visibilityDirty) return;
      this.#visibilityDirty = true;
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
      this.#mountTile();
      const nextGrid = this.getGridOptions();
      if (nextGrid.rows !== prevGrid.rows || nextGrid.min_columns !== prevGrid.min_columns || nextGrid.columns !== prevGrid.columns) {
        const target = this.parentElement?.tagName === "HUI-CARD" ? this.parentElement : this;
        target.dispatchEvent(new CustomEvent("card-updated", { bubbles: true, composed: true }));
      }
    }
    #mountTile() {
      const config = this.#effectiveConfig();
      if (config) {
        this.#entityIds = [...new Set([
          config.entity,
          config.icon_entity,
          config.title_entity,
          config.more_info_entity,
          ...(config.states ?? []).map(({ entity }) => entity),
          ...(config.controls ?? []).map(({ entity }) => entity)
        ].filter((id) => Boolean(id)))];
      }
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
        (total, control) => total + (control.type === "native" ? control.features.length : 1),
        0
      );
      const below = inline ? Math.ceil(Math.max(0, features - 1) / inlineColumns) : features;
      const height = 1 + Number(!!config?.vertical) + below;
      return { columns: 6, rows: height, min_columns: config?.vertical ? 3 : inline && features ? 12 : 6, min_rows: height };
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
    set hass(hass) {
      const previous = this.#hass;
      this.#hass = hass;
      const commonChanged = !previous || !hass || commonHassKeys.some((key) => hass[key] !== previous[key]);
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
      if (tile && tile === this.#tile && (commonChanged || this.#entityIds.some((id) => hass.states[id] !== previous.states[id]))) {
        tile.hass = hass;
      }
    }
  };
  if (!customElements.get(tag)) {
    customElements.define(tag, MultiEntityTile);
    window.customCards ??= [];
    window.customCards.push({
      type: tag,
      name: "Multi-Entity Tile",
      description: "Tile card with independent entities for the icon, title, states, and controls."
    });
  }
})();
