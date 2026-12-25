import type { CardConfig, HAElement, HomeAssistant, FeatureLayout, FormSchema, VisibilityCondition } from "../src/types.ts";

/** Synthetic component surface inspected by the browser regression suite. */
export interface FixtureSchema extends FormSchema {
  schema: FixtureSchema[];
  selector: Record<string, unknown> & {
    select: { mode?: string; options: { label: string; value?: string; disabled?: boolean }[] };
    ui_action: { default_action: string };
  };
}
export interface FixtureElement extends HAElement {
  schema: FixtureSchema[];
  shadowRoot: ShadowRoot;
  _config: CardConfig;
  renderRoot: ShadowRoot;
  hassWrites: number;
  preview: boolean;
  _featureLayout(config: CardConfig): FeatureLayout;
  _featureRows(config: CardConfig): number;
  willUpdate(): void;
  updated(): void;
  _conditionsVisible(): boolean;
  _conditionContext: { entity_id?: string };
  setupConditionalListeners(): void;
}
export interface FixtureConstructor extends CustomElementConstructor {
  new(): FixtureElement;
  getConfigElement(): Promise<FixtureElement>;
  getStubConfig(hass: HomeAssistant, entities?: string[], fallback?: string[]): CardConfig;
}
export type BrowserCoverageEntry = Awaited<ReturnType<import("playwright").Page["coverage"]["stopJSCoverage"]>>[number];

declare global {
  interface Window {
    requireFixture<T>(value: T | null | undefined, description: string): T;
    makeHass(options?: { language?: string }): HomeAssistant;
    installNativeVisibility(
      evaluate: (conditions: [VisibilityCondition, ...VisibilityCondition[]], hass: HomeAssistant, entityId?: string) => boolean,
    ): { readonly listenerCount: number; notify(): void };
  }
}
