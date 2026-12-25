import { isEntityId, nativeFeatureType, validateConfig } from "./config.ts";
import { getStrings, resolveLanguage } from "./localization.ts";
import { tag } from "./tags.ts";
import type { CardConfig, FeatureConfig, Language, StateConfig } from "./types.ts";

const forbiddenKeys = new Set(["__proto__", "constructor", "prototype"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function safeClone(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(safeClone);
  if (!value || typeof value !== "object") return value;
  const clone: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (!forbiddenKeys.has(key)) clone[key] = safeClone(item);
  }
  return clone;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function convertStateContent(value: unknown, entity: string, lang: Language): StateConfig[] {
  let items: unknown[] | null = null;
  if (typeof value === "string") items = [value];
  else if (Array.isArray(value)) items = value;
  if (!items?.every(isNonEmptyString)) {
    throw new Error(getStrings(lang).errors.invalid_tile_state_content);
  }
  return items.map((item) => ({ entity, attribute: item.trim() }));
}

function isValidFeature(value: unknown): value is FeatureConfig {
  return isPlainObject(value) && typeof value.type === "string" && value.type.trim().length > 0;
}

function convertFeatures(converted: Record<string, unknown>, entity: string, lang: Language) {
  const { features } = converted;
  if (features === undefined) return;
  if (!Array.isArray(features) || !features.every(isValidFeature)) {
    throw new Error(getStrings(lang).errors.invalid_features);
  }
  if (!features.length) {
    delete converted.features;
    return;
  }
  if (features.every((feature) => nativeFeatureType.test(feature.type))) {
    converted.controls = [{ type: "native", entity, features }];
    delete converted.features;
    if (converted.features_position === undefined && !converted.vertical) {
      converted.features_position = "bottom";
    }
  }
}

export function parseTileImportText(text: string, lang = resolveLanguage()): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(getStrings(lang).errors.invalid_tile_import_syntax);
  }
}

function validateNativeTileFields(converted: Record<string, unknown>, lang: Language): string {
  const { errors } = getStrings(lang);
  if (converted.type !== undefined && converted.type !== "tile") {
    const foundType = typeof converted.type === "string"
      ? converted.type
      : (JSON.stringify(converted.type) ?? typeof converted.type);
    throw new Error(errors.invalid_tile_import_type(foundType));
  }
  if (!isEntityId(converted.entity)) {
    throw new Error(errors.invalid_entity("entity"));
  }
  if (converted.features_position !== undefined &&
      converted.features_position !== "inline" &&
      converted.features_position !== "bottom") {
    throw new Error(errors.invalid_tile_import_field("features_position"));
  }
  for (const field of ["states", "controls"] as const) {
    if (converted[field] !== undefined) throw new Error(errors.invalid_tile_import_field(field));
  }
  return converted.entity;
}

export function convertNativeTileConfig(input: unknown, lang = resolveLanguage()): CardConfig {
  const { errors } = getStrings(lang);
  if (!isPlainObject(input)) {
    throw new Error(errors.invalid_tile_import);
  }
  const converted = safeClone(input) as Record<string, unknown>;
  const entity = validateNativeTileFields(converted, lang);
  if (converted.state_content !== undefined) {
    const mapped = convertStateContent(converted.state_content, entity, lang);
    delete converted.state_content;
    if (mapped.length) converted.states = mapped;
  }
  convertFeatures(converted, entity, lang);
  converted.type = `custom:${tag}`;
  validateConfig(converted, lang);
  return converted;
}
