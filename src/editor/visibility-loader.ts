let visibilityEditorLoader: Promise<boolean> | undefined;

export function loadVisibilityEditor() {
  if (customElements.get("hui-card-visibility-editor")) return Promise.resolve(true);
  visibilityEditorLoader ??= (async () => {
    if (typeof window.loadCardHelpers !== "function") return false;
    const helpers = await window.loadCardHelpers();
    helpers.createCardElement({ type: "conditional", conditions: [], card: { type: "tile", entity: "sun.sun" } });
    await customElements.whenDefined("hui-conditional-card");
    const Conditional = customElements.get("hui-conditional-card") as (CustomElementConstructor & { getConfigElement?(): Promise<HTMLElement> }) | undefined;
    if (typeof Conditional?.getConfigElement === "function") await Conditional.getConfigElement();
    return Boolean(customElements.get("hui-card-visibility-editor"));
  })().then((ready) => {
    if (!ready) visibilityEditorLoader = undefined;
    return ready;
  }, () => {
    visibilityEditorLoader = undefined;
    return false;
  });
  return visibilityEditorLoader;
}
