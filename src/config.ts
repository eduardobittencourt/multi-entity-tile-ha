import { validColor, validRule } from "./state-colors.ts";
import type { CardConfig, ControlConfig, ControlDraft, ControlKind, FeatureColumns, Language, StateConfig, StateObject } from "./types.ts";
import { resolveLanguage, getStrings } from "./localization.ts";

export const inlineColumns = 3;
export const maxFeatureColumns = 4;
export const isEntityId = (value: unknown): value is string => typeof value === "string" && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(value);
export const isFeatureColumns = (value: unknown): value is FeatureColumns =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= maxFeatureColumns;
export const entityDomain = (entity: string) => entity.substring(0, entity.indexOf("."));
export const pressServices: ReadonlyMap<string, string> = new Map([
  ["button", "press"],
  ["input_button", "press"],
  ["scene", "turn_on"],
  ["script", "turn_on"],
]);
const validControlTypes = new Set<string>(["native", "button", "toggle", "more-info", "action"] satisfies ControlKind[]);
export const nativeFeatureType = /^[a-z][a-z0-9-]*$/;

export function validateState(state: Partial<StateConfig>, lang = resolveLanguage()): asserts state is StateConfig {
  if (!isEntityId(state?.entity)) {
    throw new Error(getStrings(lang).errors.missing_state_entity);
  }
  for (const key of ["hide_unknown", "hide_unavailable"] as const) {
    if (state[key] !== undefined && typeof state[key] !== "boolean") {
      throw new Error(getStrings(lang).errors.invalid_state_flag(key, state.entity));
    }
  }
  if ((state.color !== undefined && !validColor(state.color)) ||
      (state.color_rules !== undefined && (!Array.isArray(state.color_rules) || !state.color_rules.every(validRule)))) {
    throw new Error(getStrings(lang).errors.invalid_state_color);
  }
  validateVisibility(state.visibility, state.entity, lang);
}

const timestampFields = new Map<string, "last_changed" | "last_updated">([
  ["last_changed", "last_changed"],
  ["last-changed", "last_changed"],
  ["last_updated", "last_updated"],
  ["last-updated", "last_updated"],
]);

function ownAttribute(attributes: Record<string, unknown> | undefined, attribute: string) {
  return attributes && Object.hasOwn(attributes, attribute) ? attributes[attribute] : undefined;
}

export function isStateValueHidden(
  state: Pick<StateConfig, "attribute" | "hide_unknown" | "hide_unavailable">,
  stateObj: StateObject | undefined,
): boolean {
  if (!stateObj || (!state.hide_unknown && !state.hide_unavailable)) return false;
  const value = displayedValue(state, stateObj);
  return (Boolean(state.hide_unknown) && value === "unknown") ||
    (Boolean(state.hide_unavailable) && value === "unavailable");
}

export function displayedValue(state: Pick<StateConfig, "attribute">, stateObj?: StateObject) {
  if (!stateObj) return;
  const { attribute } = state;
  const timestampField = attribute ? timestampFields.get(attribute) : undefined;
  let value: unknown;
  if (!attribute || attribute === "state") {
    value = stateObj.state;
  } else if (timestampField) {
    value = stateObj[timestampField] ?? ownAttribute(stateObj.attributes, attribute) ?? stateObj.state;
  } else {
    value = ownAttribute(stateObj.attributes, attribute) ?? stateObj.state;
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function validateVisibility(value: unknown, entity: string, lang: Language) {
  if (value !== undefined && (!Array.isArray(value) || value.some((item) => !isRecord(item)))) {
    throw new Error(getStrings(lang).errors.invalid_visibility(entity));
  }
}

function validateEntities(list: unknown, key: "states" | "controls", lang: Language): asserts list is { entity: string }[] | undefined {
  if (list !== undefined && (!Array.isArray(list) || list.some((item) => !isEntityId(item?.entity)))) {
    throw new Error(getStrings(lang).errors.invalid_list_entity(key));
  }
}

export function validateConfig(config: unknown, lang = resolveLanguage()): asserts config is CardConfig {
  const { errors } = getStrings(lang);
  if (!isRecord(config)) {
    throw new Error(errors.invalid_config);
  }
  for (const key of ["entity", "icon_entity", "title_entity", "more_info_entity"]) {
    if ((key === "entity" || (config[key] != null && config[key] !== "")) && !isEntityId(config[key])) {
      throw new Error(errors.invalid_entity(key));
    }
  }
  validateEntities(config.states, "states", lang);
  validateEntities(config.controls, "controls", lang);
  if (config.features != null && (!Array.isArray(config.features) ||
      config.features.some((feature) => typeof feature?.type !== "string" || !feature.type.trim()))) {
    throw new Error(errors.invalid_features);
  }
  if (config.features_columns !== undefined && !isFeatureColumns(config.features_columns)) {
    throw new Error(errors.invalid_features_columns);
  }
  for (const state of config.states ?? []) validateState(state, lang);
  for (const control of config.controls ?? []) validateControl(control, lang);
}

export function validateControl(control: ControlDraft, lang = resolveLanguage()): asserts control is ControlConfig {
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
  if (kind === "button" && !pressServices.has(entityDomain(control.entity))) {
    throw new Error(errors.invalid_button_entity(control.entity));
  }
  if (kind === "action" && !isEntityId(control.perform_action)) {
    throw new Error(errors.invalid_action);
  }
  if (control.data !== undefined && !isRecord(control.data)) {
    throw new Error(errors.invalid_control_data(control.entity));
  }
  validateVisibility(control.visibility, control.entity, lang);
}

export function sameConfig(previous: unknown, next: unknown): boolean {
  if (previous === next) return true;
  if (!previous || !next || typeof previous !== "object" || typeof next !== "object" ||
      Array.isArray(previous) !== Array.isArray(next)) return false;
  if (Array.isArray(previous) && previous.length !== (next as unknown[]).length) return false;
  const keys = Object.keys(previous).filter((key) => (previous as Record<string, unknown>)[key] !== undefined);
  return keys.length === Object.keys(next).filter((key) => (next as Record<string, unknown>)[key] !== undefined).length &&
    keys.every((key) => Object.hasOwn(next, key) && sameConfig((previous as Record<string, unknown>)[key], (next as Record<string, unknown>)[key]));
}

export function featurePosition(config?: CardConfig) {
  if (config?.vertical) return "bottom";
  return config?.features_position ?? (config?.controls?.length ? "inline" : "bottom");
}

export function featureColumns(
  config: CardConfig | undefined,
  belowCount: number,
  inline = featurePosition(config) === "inline",
): number {
  if (belowCount <= 0) return 0;
  if (config?.features_columns !== undefined) return Math.min(config.features_columns, belowCount);
  return inline ? Math.min(inlineColumns, belowCount) : 1;
}
