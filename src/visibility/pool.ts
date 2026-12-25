import type { HomeAssistant, VisibilityCondition, VisibilityDependencies, VisibilityObserver } from "../types.ts";
import { visibilityTag } from "../tags.ts";
import { collectVisibilityMeta, visibilityEntitiesChanged } from "./dependencies.ts";
import { registerVisibilityObserver } from "./observer.ts";

type Listener = (visible: boolean) => void;
interface Group {
  element: VisibilityObserver;
  dependencies: VisibilityDependencies;
  listeners: Set<Listener>;
  visible: boolean;
}

// A pool belongs to one card or editor. Implicit conditions depend on the entry's entity.
export class ConditionPool {
  readonly #groups = new Map<string, Group>();
  readonly #root: ShadowRoot;

  constructor(root: ShadowRoot) {
    this.#root = root;
  }

  watch(conditions: VisibilityCondition[], entity: string, hass: HomeAssistant | undefined, listener: Listener) {
    const meta = collectVisibilityMeta(conditions, entity, registerVisibilityObserver());
    const key = JSON.stringify([meta.entity, conditions]);
    const group = this.#groups.get(key) ?? this.#create(key, conditions, meta, hass);
    group.listeners.add(listener);
    return {
      get visible() { return group.visible; },
      release: () => {
        if (group.listeners.delete(listener) && !group.listeners.size) this.#remove(key, group);
      },
    };
  }

  #create(key: string, conditions: VisibilityCondition[], meta: ReturnType<typeof collectVisibilityMeta>, hass?: HomeAssistant) {
    const element = document.createElement(visibilityTag);
    element.hidden = true;
    this.#root.append(element);
    element.configure(conditions, meta.entity);
    if (hass) element.hass = hass;
    const group: Group = { element, dependencies: meta.dependencies, listeners: new Set(), visible: element.visible };
    element.onChange = (visible) => {
      group.visible = visible;
      for (const notify of group.listeners) notify(visible);
    };
    this.#groups.set(key, group);
    return group;
  }

  update(previous: HomeAssistant | undefined, hass: HomeAssistant | undefined, commonChanged: boolean) {
    for (const { element, dependencies } of this.#groups.values()) {
      if (commonChanged || (previous && hass && visibilityEntitiesChanged(dependencies, previous, hass))) {
        element.hass = hass;
      }
    }
  }

  #remove(key: string, group: Group) {
    group.element.onChange = undefined;
    group.element.remove();
    this.#groups.delete(key);
  }

  clear() {
    for (const [key, group] of this.#groups) this.#remove(key, group);
  }
}
