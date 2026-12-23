import type { HomeAssistant, VisibilityCondition, ConditionalElement } from "../types.ts";
import { isEntityId } from "../config.ts";
import { visibilityTag } from "../tags.ts";
import { isEntityReference } from "./dependencies.ts";

function collectMediaQueries(conditions: VisibilityCondition[] | undefined, queries: Set<string>) {
  if (!Array.isArray(conditions)) return;
  for (const item of conditions) {
    if (!item || typeof item !== "object") continue;
    if (item.condition === "screen" && typeof item.media_query === "string" && item.media_query) {
      queries.add(item.media_query);
    }
    if (Array.isArray(item.conditions)) collectMediaQueries(item.conditions, queries);
  }
}

// Undefined means the fallback cannot determine the result, even under negation.
type ConditionResult = boolean | undefined;

function evaluateGroup<T>(items: T[] | undefined, mode: "and" | "or", evaluate: (item: T) => ConditionResult): ConditionResult {
  if (!Array.isArray(items) || !items.length) return undefined;
  const decisive = mode === "or";
  let unknown = false;
  for (const item of items) {
    const result = evaluate(item);
    if (result === decisive) return decisive;
    if (result === undefined) unknown = true;
  }
  return unknown ? undefined : !decisive;
}

function conditionEntities(condition: VisibilityCondition, contextEntity?: string) {
  if (condition.entity_id === null || condition.entity === null) return undefined;
  const ids = condition.entity_id ?? condition.entity ?? contextEntity;
  const list = Array.isArray(ids) ? ids : [ids];
  return list.every(isEntityId) ? list : undefined;
}

function evaluateStateCondition(condition: VisibilityCondition, hass: HomeAssistant, contextEntity?: string) {
  // Saved configurations can contain both fields. Validate state first without falling back on malformed values.
  const positive = condition.state !== undefined;
  const expected = positive ? condition.state : condition.state_not;
  const values = Array.isArray(expected) ? expected : [expected];
  if (!values.length || !values.every((value) => typeof value === "string")) return undefined;
  return evaluateGroup(conditionEntities(condition, contextEntity), "and", (id) => {
    const current = hass.states[id]?.state;
    if (current === undefined) return undefined;
    return positive ? values.includes(current) : !values.includes(current);
  });
}

function finiteNumber(value: unknown) {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function evaluateNumericCondition(condition: VisibilityCondition, hass: HomeAssistant, contextEntity?: string) {
  if (condition.above === undefined && condition.below === undefined) return undefined;
  const bound = (limit: string | number) => finiteNumber(isEntityReference(limit) ? hass.states[limit]?.state : limit);
  const above = condition.above === undefined ? -Infinity : bound(condition.above);
  const below = condition.below === undefined ? Infinity : bound(condition.below);
  if (above === undefined || below === undefined) return undefined;
  return evaluateGroup(conditionEntities(condition, contextEntity), "and", (id) => {
    const value = finiteNumber(hass.states[id]?.state);
    return value === undefined ? undefined : value > above && value < below;
  });
}

function evaluateFallbackCondition(condition: VisibilityCondition, hass: HomeAssistant, contextEntity?: string): ConditionResult {
  if (!condition || typeof condition !== "object") return undefined;
  switch (condition.condition) {
    case "state":
      return evaluateStateCondition(condition, hass, contextEntity);
    case "numeric_state":
      return evaluateNumericCondition(condition, hass, contextEntity);
    case "user":
      if (!hass.user?.id || !Array.isArray(condition.users) || !condition.users.length ||
          !condition.users.every((id) => typeof id === "string" && id)) return undefined;
      return condition.users.includes(hass.user.id);
    case "screen":
      return typeof condition.media_query === "string" && condition.media_query.trim() && typeof window.matchMedia === "function"
        ? window.matchMedia(condition.media_query).matches : undefined;
    case "and":
    case "or":
    case "not": {
      if (!Array.isArray(condition.conditions)) return undefined;
      const mode = condition.condition === "and" ? "and" : "or";
      const result = evaluateGroup(condition.conditions, mode, (item) => evaluateFallbackCondition(item, hass, contextEntity));
      return condition.condition === "not" && result !== undefined ? !result : result;
    }
    default:
      return undefined;
  }
}

// Return whether the registered observer uses HA's native evaluator.
export function registerVisibilityObserver() {
  const registered = customElements.get(visibilityTag);
  if (registered) return typeof registered.prototype._conditionsVisible === "function";
  const HuiCard = customElements.get("hui-card");
  const Mixin = HuiCard && Object.getPrototypeOf(HuiCard) as { new(): ConditionalElement };
  if (typeof Mixin?.prototype?._conditionsVisible === "function" &&
      typeof Mixin?.prototype?.setupConditionalListeners === "function") {
    customElements.define(visibilityTag, class extends Mixin {
      #hass: HomeAssistant | undefined;
      onChange: ((visible: boolean) => void) | undefined;
      #last: boolean | undefined;

      createRenderRoot() {
        return this;
      }

      connectedCallback() {
        super.connectedCallback();
        this._updateVisibility();
      }

      set hass(hass: HomeAssistant | undefined) {
        this.#hass = hass;
        this.setupConditionalListeners();
        this._updateVisibility();
      }

      get hass() {
        return this.#hass;
      }

      configure(visibility: VisibilityCondition[], entityId?: string) {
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
    #hass: HomeAssistant | undefined;
    #visibility: VisibilityCondition[] | undefined;
    #entityId: string | undefined;
    onChange: ((visible: boolean) => void) | undefined;
    #last: boolean | undefined;
    #cleanups: (() => void)[] = [];

    connectedCallback() {
      this.#bindMedia();
      this.#notify();
    }

    disconnectedCallback() {
      this.#unbindMedia();
    }

    set hass(hass: HomeAssistant | undefined) {
      this.#hass = hass;
      this.#notify();
    }

    get hass() {
      return this.#hass;
    }

    configure(visibility: VisibilityCondition[], entityId?: string) {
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
      const queries = new Set<string>();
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
