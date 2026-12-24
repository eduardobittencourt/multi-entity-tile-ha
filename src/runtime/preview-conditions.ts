import type { CardConfig } from "../types.ts";
import { sameConfig } from "../config.ts";

const activePreviews = new Map<object, CardConfig>();
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of Array.from(listeners)) listener();
}

export function setLiveConditionPreview(owner: object, config: CardConfig | undefined) {
  if (config === undefined) {
    if (!activePreviews.delete(owner)) return;
    notifyListeners();
    return;
  }
  const previous = activePreviews.get(owner);
  if (previous !== undefined && sameConfig(previous, config)) return;
  activePreviews.set(owner, structuredClone(config));
  notifyListeners();
}

export function isLiveConditionPreview(config: CardConfig | undefined): boolean {
  if (!config || !activePreviews.size) return false;
  for (const target of activePreviews.values()) {
    if (sameConfig(target, config)) return true;
  }
  return false;
}

export function subscribeLiveConditionPreview(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
