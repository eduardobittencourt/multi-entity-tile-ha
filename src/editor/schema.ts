import type { CardConfig, ControlKind, FormDraft, HomeAssistant, FormSchema, Language } from "../types.ts";
import { entityDomain, isEntityId, maxFeatureColumns, pressServices } from "../config.ts";
import { resolveLanguage, getStrings, localizeHa, layoutLabels, layoutOptions } from "../localization.ts";

const entitySelector = { entity: {} };
const textSelector = { text: {} };
const iconSelector = { icon: {} };
const featureColumnValues = Array.from({ length: maxFeatureColumns }, (_, index) => String(index + 1));

const toggleIconDomains = new Set([
  "automation", "button", "fan", "group", "humidifier", "input_boolean",
  "input_button", "light", "scene", "siren", "switch", "valve",
]);

function defaultIconTapAction(entityId: string | undefined, services: HomeAssistant["services"]) {
  if (!entityId || !isEntityId(entityId)) return "more-info";
  const domain = entityDomain(entityId);
  if (toggleIconDomains.has(domain) || (services?.[domain]?.turn_on && services?.[domain]?.turn_off)) {
    return "toggle";
  }
  return "none";
}

export function layoutSelector(name: keyof typeof layoutOptions, lang: Language, disabledOption: string | undefined, hass: HomeAssistant | undefined) {
  const options = Object.entries(layoutOptions[name]).map(([value, entry]) => ({
    label: entry.haLabel ? localizeHa(hass, entry.haLabel, entry.label[lang]) : entry.label[lang],
    description: entry.haDescription
      ? localizeHa(hass, entry.haDescription, entry.description?.[lang])
      : entry.description?.[lang],
    value,
    image: {
      src: `/static/images/form/tile_${name}_${value}.svg`,
      src_dark: `/static/images/form/tile_${name}_${value}_dark.svg`,
      flip_rtl: true,
    },
    disabled: value === disabledOption,
  }));
  return { name, required: true, selector: { select: { mode: "box", options } } };
}

export function featuresColumnsSelector(lang: Language): FormSchema {
  const { ui } = getStrings(lang);
  return {
    name: "features_columns",
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "auto", label: ui.features_columns_auto },
          ...featureColumnValues.map((value) => ({ value, label: value })),
        ],
      },
    },
  };
}

export function contentLayout(config: FormDraft) {
  return config.vertical ? "vertical" : "horizontal";
}

export function contentFormData(config: CardConfig) {
  const data: CardConfig = { ...config, content_layout: contentLayout(config) };
  delete data.states;
  delete data.controls;
  for (const key of interactionKeys) delete data[key];
  return data;
}

export const interactionKeys = [
  "more_info_entity", "tap_action", "hold_action", "double_tap_action",
  "icon_tap_action", "icon_hold_action", "icon_double_tap_action",
];

export function interactionsFormData(config: CardConfig) {
  const data: CardConfig = { entity: config.entity };
  if (config.icon_entity) data.icon_entity = config.icon_entity;
  for (const key of interactionKeys) {
    if (config[key] !== undefined) data[key] = config[key];
  }
  return data;
}

export function contentSchema(config: CardConfig, hass: HomeAssistant | undefined, lang = resolveLanguage(hass)) {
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
            { name: "hide_state", selector: { boolean: {} } },
          ],
        },
        {
          name: "time_format",
          visible: { field: "hide_state", operator: "not_eq", value: true },
          selector: { ui_time_format: {} },
        },
        layoutSelector("content_layout", lang, undefined, hass),
      ],
    },
  ];
}

export function interactionsSchema(config: CardConfig, hass: HomeAssistant | undefined, lang = resolveLanguage(hass)) {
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
          context: iconContext,
        },
        {
          name: "",
          type: "optional_actions",
          flatten: true,
          schema: ["hold_action", "icon_hold_action", "double_tap_action", "icon_double_tap_action"].map((name) => ({
            name,
            selector: { ui_action: { default_action: "none" } },
            context: name.startsWith("icon_") ? iconContext : cardContext,
          })),
        },
      ],
    },
  ];
}

export function stateSchema() {
  return [
    { name: "entity", selector: entitySelector, required: true },
    { name: "attribute", selector: { attribute: {} }, context: { filter_entity: "entity" } },
    { name: "label", selector: textSelector },
    { name: "hide_unknown", selector: { boolean: {} } },
    { name: "hide_unavailable", selector: { boolean: {} } },
  ];
}

export function controlSchema(kind: ControlKind, services: HomeAssistant["services"], lang = resolveLanguage()) {
  if (kind === "native") return [
    { name: "entity", selector: entitySelector, required: true },
  ];
  const { ui } = getStrings(lang);
  let domains;
  if (kind === "button") domains = [...pressServices.keys()];
  if (kind === "toggle" && services) {
    domains = ["lock", ...Object.keys(services).filter((domain) => {
      const actions = services[domain];
      return actions?.turn_on && actions.turn_off;
    })];
  }
  const presentation: FormSchema[] = [
    { name: "icon", selector: iconSelector },
    { name: "accessible_label", selector: textSelector },
  ];
  if (kind === "toggle") presentation.push(
    { name: "on_icon", selector: iconSelector },
    { name: "off_icon", selector: iconSelector },
  );
  const schema: FormSchema[] = [
    { name: "entity", selector: domains ? { entity: { filter: [{ domain: domains }] } } : entitySelector, required: true },
    { name: "label", selector: textSelector },
  ];
  if (kind === "action") schema.push({ name: "perform_action", selector: textSelector, required: true });
  if (kind === "action") presentation.push({ name: "data", selector: { object: {} } });
  schema.push({ name: "", type: "expandable", title: ui.advanced_options, schema: presentation });
  return schema;
}
