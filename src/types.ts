/** The subset of Home Assistant's frontend contracts used by this card. */
export interface StateObject {
  entity_id: string;
  state: string;
  attributes?: Record<string, unknown>;
  last_changed?: string;
  last_updated?: string;
}
export interface HomeAssistant {
  states: Record<string, StateObject>;
  language?: string;
  locale?: { language?: string; [key: string]: unknown };
  user?: { id: string };
  entities?: Record<string, unknown>;
  services?: Record<string, Record<string, unknown>>;
  formatEntityName(state: StateObject, name?: unknown): string;
  localize?(key: string): string;
  callService?(domain: string, service: string, data: Record<string, unknown>, target: { entity_id: string }): Promise<unknown>;
  [key: string]: unknown;
}
export interface VisibilityCondition {
  condition?: string;
  entity_id?: string | string[];
  entity?: string | string[];
  zone?: string;
  state?: string | string[];
  state_not?: string | string[];
  above?: string | number;
  below?: string | number;
  users?: string[];
  media_query?: string;
  conditions?: VisibilityCondition | VisibilityCondition[];
  target?: Record<string, unknown>;
  match_mode?: string;
  [key: string]: unknown;
}
export interface FeatureConfig {
  type: string;
  entity?: string;
  feature?: FeatureConfig;
  control?: LegacyControl;
  [key: string]: unknown;
}

export type StateConfig = {
  color?: import("./state-colors.ts").StateColor;
  color_rules?: import("./state-colors.ts").ColorRule[];
  entity: string;
  attribute?: string;
  label?: string;
  visibility?: VisibilityCondition[];
  hide_unknown?: boolean;
  hide_unavailable?: boolean;
};

type ControlFields = {
  entity: string;
  visibility?: VisibilityCondition[];
  data?: Record<string, unknown>;
  row?: unknown;
};

export type NativeControl = ControlFields & {
  type: "native";
  features: [FeatureConfig, ...FeatureConfig[]];
};

type ButtonFields = {
  label?: string;
  accessible_label?: string;
  icon?: string;
};

export type LegacyControl = ControlFields & ButtonFields & (
  | { type?: "button" }
  | { type: "more-info" }
  | { type: "toggle"; on_icon?: string; off_icon?: string }
  | { type: "action"; perform_action: string }
);
export type ControlConfig = NativeControl | LegacyControl;
export type ControlKind = NonNullable<ControlConfig["type"]>;
export type FeatureColumns = 1 | 2 | 3 | 4;

interface CardOptions {
  type?: string;
  icon_entity?: string;
  title_entity?: string;
  more_info_entity?: string;
  name?: string | Record<string, unknown>;
  features?: FeatureConfig[];
  state_content?: string | string[];
  features_position?: string;
  vertical?: boolean;
  hide_state?: boolean;
  show_entity_picture?: boolean;
  time_format?: string;
  icon?: string;
  tap_action?: ActionConfig;
  hold_action?: ActionConfig;
  double_tap_action?: ActionConfig;
  icon_tap_action?: ActionConfig;
  icon_hold_action?: ActionConfig;
  icon_double_tap_action?: ActionConfig;
  [key: string]: unknown;
}

/** Saved YAML after validation. Native Tile options pass through unchanged. */
export interface CardConfig extends CardOptions {
  entity: string;
  features_columns?: FeatureColumns;
  states?: StateConfig[];
  controls?: ControlConfig[];
}

/** A form can temporarily have no entity, feature or action. */
export type ControlDraft = Partial<ControlFields> & ButtonFields & {
  type?: string;
  features?: FeatureConfig[];
  on_icon?: string;
  off_icon?: string;
  perform_action?: string;
};

export interface FormDraft extends CardOptions, Partial<StateConfig>, ControlDraft {
  features_columns?: FeatureColumns | string;
  states?: Partial<StateConfig>[];
  controls?: ControlDraft[];
}

export interface ActionConfig { action: string; entity?: string; [key: string]: unknown }
export interface GridOptions { columns: number; rows: number; min_columns: number; min_rows: number }
export interface FeatureLayout { inline: FeatureConfig[]; below: FeatureConfig[]; columns: number }
export interface FormSchema {
  name: string;
  selector?: Record<string, unknown>;
  schema?: FormSchema[];
  [key: string]: unknown;
}
export interface HAYamlEditorEventDetail {
  value?: unknown;
  isValid?: boolean;
  errorMsg?: string;
}
export interface HAYamlEditorElement extends HTMLElement {
  hass: HomeAssistant | undefined;
  autoUpdate: boolean;
  required: boolean;
  setValue?(value: unknown): void;
  addEventListener(
    type: "value-changed",
    listener: (this: HTMLElement, event: CustomEvent<HAYamlEditorEventDetail>) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
}
export interface HAEventMap extends HTMLElementEventMap {
  "value-changed": CustomEvent<{ value: FormDraft }>;
  "features-changed": CustomEvent<{ features: FeatureConfig[] }>;
  "expanded-will-change": CustomEvent<{ expanded: boolean }>;
  "item-moved": CustomEvent<{ oldIndex: number; newIndex: number }>;
  "edit-detail-element": CustomEvent<{ subElementConfig: { index: number; elementConfig: FeatureConfig } }>;
  "edit-sub-element": CustomEvent<{ config: FeatureConfig; saveConfig(feature: FeatureConfig): void }>;
  "config-changed": CustomEvent<{ config: CardConfig }>;
  "hass-more-info": CustomEvent<{ entityId: string }>;
}
/** Properties shared by HA's form, feature and layout custom elements. */
export interface HAElement extends HTMLElement {
  hass: HomeAssistant | undefined;
  data: FormDraft;
  schema: FormSchema[];
  computeLabel: (schema: { name: string }) => string | undefined;
  computeHelper: (schema: { name: string }) => string | undefined;
  context: { entity_id?: string };
  config: { visibility?: VisibilityCondition[] };
  features: FeatureConfig[];
  feature: FeatureConfig;
  entityId?: string;
  label: string;
  icon: string;
  color: string | undefined;
  position: string | undefined;
  disabled: boolean;
  expanded: boolean;
  columns: number;
  content: string[];
  timeFormat?: string;
  stateObj?: StateObject;
  layout: unknown;
  visible: boolean;
  onChange: ((visible: boolean) => void) | undefined;
  configure(config: CardConfig): void;
  setConfig(config: unknown): void;
  _supportsFeatureType(type: string): boolean;
  getGridOptions(): GridOptions;
  getCardSize(): number;
  addEventListener<K extends keyof HAEventMap>(type: K, listener: (this: HTMLElement, event: HAEventMap[K]) => void, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
}
export interface NativeTile extends HTMLElement {
  hass: HomeAssistant | undefined;
  _config?: CardConfig;
  renderRoot: ShadowRoot;
  layout: unknown;
  _featureLayout(config: CardConfig): FeatureLayout;
  _featureRows(config: CardConfig): number;
  setConfig(config: CardConfig): void;
  willUpdate(changed?: Map<PropertyKey, unknown>): void;
  updated(changed?: Map<PropertyKey, unknown>): void;
  getCardSize?(): number;
  getGridOptions?(): GridOptions;
}
export interface NativeTileConstructor {
  new(): NativeTile;
  getConfigElement(): Promise<HTMLElement>;
}
export interface TileRenderer extends NativeTile {
  colorResults: WeakMap<StateConfig, boolean[]>;
  refreshColors(changed: Set<StateConfig>): void;
  configure(config: CardConfig, dynamicStates?: boolean): void;
  setVisibleStates(states: StateConfig[], hass: HomeAssistant | undefined): void;
}
export interface VisibilityObserver extends HTMLElement {
  hass: HomeAssistant | undefined;
  visible: boolean;
  onChange: ((visible: boolean) => void) | undefined;
  configure(visibility: VisibilityCondition[], entityId?: string): void;
}
export interface ConditionalElement extends HTMLElement {
  _conditionContext: { entity_id?: string };
  _config: { visibility: VisibilityCondition[] };
  connectedCallback(): void;
  setupConditionalListeners(): void;
  _conditionsVisible(): boolean;
}
export interface RowVisibilityObserver {
  key: string;
  readonly visible: boolean;
  release(): void;
}
interface EditorRow {
  row: HAElement;
  detail: HAElement;
  form: HAElement;
  visibilityEditor?: HAElement;
  loadingVisibility?: boolean;
  visibilityObserver?: RowVisibilityObserver;
}
export interface StateEntry extends EditorRow {
  scope: "state";
  localizeColors?: () => void;
  syncColors?: () => void;
  syncColorHass?: (valueChanged: boolean) => void;
  releaseColors?: () => void;
  committed?: StateConfig;
}
export interface ControlEntry extends EditorRow {
  scope: "control";
  committed?: ControlConfig;
  kind: ControlKind;
  featureEditor?: HAElement;
}
export type EditorEntry = StateEntry | ControlEntry;
export interface VisibilityDependencies { entityIds: string[]; hasLocation: boolean; trackAllZones: boolean }
export type Language = "en" | "pt-BR";

declare global {
  interface Window {
    loadCardHelpers(): Promise<{ createCardElement(config: Record<string, unknown>): HTMLElement }>;
    customCards?: { type: string; name: string; description: string }[];
  }
  interface HTMLElementTagNameMap {
    "ha-form": HAElement;
    "ha-icon": HAElement;
    "ha-yaml-editor": HAYamlEditorElement;
    "ha-control-button": HAElement;
    "hui-card-feature": HAElement;
    "hui-card-features": HAElement;
    "hui-card-features-editor": HAElement;
    "hui-card-visibility-editor": HAElement;
    "state-display": HAElement;
    "multi-entity-tile-renderer": TileRenderer;
    "multi-entity-tile-visibility": VisibilityObserver;
  }
}
