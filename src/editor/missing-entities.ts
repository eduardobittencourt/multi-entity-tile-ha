import type { CardConfig, ControlDraft, HomeAssistant, StateConfig, VisibilityCondition } from "../types.ts";
import { isEntityId } from "../config.ts";
import { isEntityReference } from "../visibility/dependencies.ts";

const cardEntityKeys = ["entity", "icon_entity", "title_entity", "more_info_entity"] as const;

function addLocationZoneTargets(item: VisibilityCondition, entities: Set<string>) {
  const target = item.target;
  if (!target || typeof target !== "object") return;
  for (const id of [target.entity_id].flat()) {
    if (isEntityId(id) && id.startsWith("zone.")) entities.add(id);
  }
}

function addConditionEntityRefs(item: VisibilityCondition, entities: Set<string>) {
  for (const id of [item.entity_id, item.entity, item.zone].flat()) {
    if (isEntityId(id)) entities.add(id);
  }
  if (item.condition === "location") addLocationZoneTargets(item, entities);
  for (const value of [item.above, item.below].flat()) {
    if (isEntityReference(value)) entities.add(value);
  }
  if (item.condition === "sun") entities.add("sun.sun");
}

function walkVisibilityConditions(list: readonly unknown[], entities: Set<string>) {
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as VisibilityCondition;
    addConditionEntityRefs(item, entities);
    if (Array.isArray(item.conditions)) walkVisibilityConditions(item.conditions, entities);
    else if (item.conditions && typeof item.conditions === "object") {
      walkVisibilityConditions([item.conditions], entities);
    }
  }
}

function addEntryEntityRefs(entry: Partial<StateConfig> | ControlDraft, entities: Set<string>) {
  if (isEntityId(entry.entity)) entities.add(entry.entity);
  if ("color_rules" in entry && Array.isArray(entry.color_rules)) {
    for (const rule of entry.color_rules) {
      if (rule && typeof rule === "object" && Array.isArray(rule.conditions)) {
        walkVisibilityConditions(rule.conditions, entities);
      }
    }
  }
  if (Array.isArray(entry.visibility)) walkVisibilityConditions(entry.visibility, entities);
}

export function collectVisibilityEntityRefs(conditions: VisibilityCondition[] | undefined): string[] {
  if (!Array.isArray(conditions) || !conditions.length) return [];
  const entities = new Set<string>();
  walkVisibilityConditions(conditions, entities);
  return [...entities];
}

export function collectEntryEntityRefs(entry: Partial<StateConfig> | ControlDraft): string[] {
  const entities = new Set<string>();
  addEntryEntityRefs(entry, entities);
  return [...entities];
}

export function collectCardEntityRefs(
  config: Partial<CardConfig> | undefined,
  stateDrafts: readonly Partial<StateConfig>[],
  controlDrafts: readonly ControlDraft[],
): string[] {
  const entities = new Set<string>();
  if (config) {
    for (const key of cardEntityKeys) {
      const value = config[key];
      if (isEntityId(value)) entities.add(value);
    }
  }
  for (const draft of stateDrafts) addEntryEntityRefs(draft, entities);
  for (const draft of controlDrafts) addEntryEntityRefs(draft, entities);
  return [...entities];
}

export function missingEntities(
  entityIds: readonly string[],
  states: HomeAssistant["states"] | undefined,
): string[] {
  if (!states) return [];
  const missing = new Set<string>();
  for (const id of entityIds) {
    if (!Object.hasOwn(states, id)) missing.add(id);
  }
  return [...missing];
}

export function trackedEntitiesExistenceChanged(
  trackedEntityIds: readonly string[],
  previousStates: HomeAssistant["states"] | undefined,
  nextStates: HomeAssistant["states"] | undefined,
): boolean {
  if (!previousStates || !nextStates) return previousStates !== nextStates;
  if (previousStates === nextStates) return false;
  return trackedEntityIds.some((id) => Object.hasOwn(previousStates, id) !== Object.hasOwn(nextStates, id));
}
