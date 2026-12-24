import type { HomeAssistant, VisibilityCondition, VisibilityDependencies } from "../types.ts";
import { isEntityId } from "../config.ts";

// HA shares immutable state snapshots across cards. Enumerate each snapshot only once.
const locationIdsByStates = new WeakMap<HomeAssistant["states"], { people: string[]; zones: string[] }>();

function locationIds(states: HomeAssistant["states"]) {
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

export function isEntityReference(value: unknown): value is string {
  // Quoted decimals such as "0.5" also match the entity ID pattern.
  return isEntityId(value) && Number.isNaN(Number(value));
}

function trackLocationTarget(item: VisibilityCondition, entities: Set<string>) {
  const target = item.target;
  if (!target || typeof target !== "object") return false;
  for (const id of [target.entity_id].flat()) {
    if (isEntityId(id) && id.startsWith("zone.")) entities.add(id);
  }
  // HA resolves indirect selectors through registries. Active zone selection can read other zones in in_zones.
  return item.match_mode === "active_zone" ||
    ["area_id", "label_id", "floor_id", "device_id"].some((key) => target[key] != null);
}

function* visibilityNodes(list: VisibilityCondition[], native: boolean): Generator<VisibilityCondition> {
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    yield item;
    if (Array.isArray(item.conditions)) yield* visibilityNodes(item.conditions, native);
    else if (native && item.conditions) yield* visibilityNodes([item.conditions], native);
  }
}

function trackEntityReferences(item: VisibilityCondition, native: boolean, entities: Set<string>) {
  const refs = [item.entity_id, item.entity, item.zone].flat().filter(isEntityId);
  for (const id of refs) entities.add(id);

  const legacy = native && !("condition" in item) && ("state" in item || "state_not" in item);
  // Track Lovelace and legacy comparisons locally. HA subscribes to core conditions on the server.
  const comparison = legacy || (native && item.condition === "state" && !("entity_id" in item))
    ? item.state ?? item.state_not : undefined;
  for (const value of [item.above, item.below, comparison].flat()) {
    if (isEntityReference(value)) entities.add(value);
  }
  // A comparison reference is independent of the entity whose state is being tested.
  return !refs.length && (legacy || item.condition === "state" || item.condition === "numeric_state");
}

export function collectVisibilityMeta(conditions: VisibilityCondition[], fallbackEntity: string, native: boolean) {
  const entities = new Set<string>();
  let hasLocation = false;
  let trackAllZones = false;
  let entity: string | undefined;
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

const commonHassKeys = [
  "locale", "language", "localize", "entities", "devices", "areas", "floors", "services", "config", "user",
  "connected", "themes", "connection",
];

export function commonHassChanged(previous: HomeAssistant, hass: HomeAssistant) {
  return commonHassKeys.some((key) => hass[key] !== previous[key]);
}

export function visibilityEntitiesChanged(dependencies: VisibilityDependencies, previous: HomeAssistant, hass: HomeAssistant) {
  const changed = (id: string) => hass.states[id] !== previous.states[id];
  if (dependencies.entityIds.some(changed)) return true;
  if (!dependencies.hasLocation) return false;
  const next = locationIds(hass.states);
  const last = locationIds(previous.states);
  return next.people.length !== last.people.length || next.people.some(changed) ||
    (dependencies.trackAllZones && (next.zones.length !== last.zones.length || next.zones.some(changed)));
}
