import { attachColors } from "./state-colors.ts";
import type {
  CardConfig, HomeAssistant, FeatureConfig, FeatureColumns, HAElement, HAYamlEditorElement, HAYamlEditorEventDetail,
  EditorEntry, FormDraft, StateConfig, ControlConfig, ControlDraft, ControlKind, NativeControl, StateEntry, ControlEntry,
} from "../types.ts";
import { convertNativeTileConfig, parseTileImportText } from "../import-tile.ts";
import {
  isEntityId, isFeatureColumns, isStateValueHidden, nativeFeatureType, validateState, validateConfig, validateControl, sameConfig,
  featurePosition,
} from "../config.ts";
import {
  layoutSelector, featuresColumnsSelector, contentLayout, contentFormData, interactionKeys, interactionsFormData,
  contentSchema, interactionsSchema, stateSchema, controlSchema,
} from "./schema.ts";
import { requiredElement, createEditorTemplates } from "./templates.ts";
import {
  collectCardEntityRefs, collectEntryEntityRefs, missingEntities, trackedEntitiesExistenceChanged,
} from "./missing-entities.ts";
import {
  resolveLanguage, getStrings, localizeHa, layoutLabels, localizedFieldHelper, localizedFieldLabel,
  localizedVisibilityLabel,
} from "../localization.ts";
import { setLiveConditionPreview } from "../runtime/preview-conditions.ts";
import { commonHassChanged } from "../visibility/dependencies.ts";
import { ConditionPool } from "../visibility/pool.ts";
import { loadVisibilityEditor } from "./visibility-loader.ts";

function entryDraft(value: FormDraft) {
  const draft = { ...value };
  if (Array.isArray(draft.visibility) && !draft.visibility.length) delete draft.visibility;
  for (const key of Object.keys(draft)) {
    if (draft[key] === undefined || draft[key] === "") delete draft[key];
  }
  return draft;
}

function stateDraft(value: FormDraft) {
  const draft = entryDraft(value);
  if (draft.hide_unknown === false) delete draft.hide_unknown;
  if (draft.hide_unavailable === false) delete draft.hide_unavailable;
  return draft;
}

function controlDraft(value: FormDraft, kind: ControlKind) {
  const draft = entryDraft(value);
  draft.type = kind;
  delete draft.row;
  return draft;
}

function syncVisibilityEditor(editor: HAElement, item: FormDraft) {
  if (editor.entityId !== item.entity) editor.entityId = item.entity;
  if (!sameConfig(editor.config?.visibility, item.visibility)) {
    editor.config = item.visibility?.length ? { visibility: item.visibility } : {};
  }
}

function syncFeatureEditor(picker: HAElement, control: ControlDraft) {
  if (picker.context.entity_id !== control.entity) picker.context = { entity_id: control.entity };
  const features = control.features ?? [];
  if (Array.isArray(features) && picker.features !== features) picker.features = features;
  return features;
}

function validateFeatureSupport(picker: HAElement, control: NativeControl, lang = resolveLanguage()) {
  const { errors } = getStrings(lang);
  if (!picker.hass?.states[control.entity] || typeof picker._supportsFeatureType !== "function") {
    throw new Error(errors.feature_support_unavailable);
  }
  const unsupported = control.features.filter(({ type }) => !picker._supportsFeatureType(type));
  if (unsupported.length) {
    throw new Error(errors.unsupported_features(unsupported.map(({ type }) => type).join(", ")));
  }
}

function entityMetaChanged(entityId: string | undefined, previous: HomeAssistant | undefined, hass: HomeAssistant | undefined) {
  if (!entityId) return false;
  return previous?.states[entityId] !== hass?.states[entityId] ||
    previous?.entities?.[entityId] !== hass?.entities?.[entityId];
}

function hasConditionalEntries(config: CardConfig | undefined): boolean {
  if (!config) return false;
  if (config.controls?.some((control) => Boolean(control.visibility?.length))) return true;
  if (config.hide_state) return false;
  return Boolean(config.states?.some((state) =>
    Boolean(state.visibility?.length || state.hide_unknown || state.hide_unavailable),
  ));
}

function moveListEntry(entries: EditorEntry[], from: number, to: number) {
  const entry = entries[from];
  const target = entries[to];
  if (!entry || !target || from === to) return false;
  entries.splice(from, 1);
  entries.splice(to, 0, entry);
  if (to < from) target.row.before(entry.row);
  else target.row.after(entry.row);
  return true;
}

function parseFeatureColumns(value: unknown): FeatureColumns | undefined | null {
  if (value === undefined || value === "" || value === "auto") return undefined;
  const parsed = typeof value === "string" && /^[1-4]$/.test(value) ? Number(value) : value;
  return isFeatureColumns(parsed) ? parsed : null;
}

let editorTemplates: ReturnType<typeof createEditorTemplates> | undefined;

export class MultiEntityTileEditor extends HTMLElement {
  get #templates() {
    editorTemplates ??= createEditorTemplates();
    return editorTemplates;
  }

  #hass: HomeAssistant | undefined;
  #lang = resolveLanguage();
  #config!: CardConfig;
  readonly #mainView: HAElement;
  readonly #subView: HAElement;
  readonly #backButton: HAElement;
  readonly #subTitle: HAElement;
  readonly #subBody: HAElement;
  readonly #statesPanel: HAElement;
  readonly #controlsPanel: HAElement;
  readonly #form: HAElement;
  readonly #interactionsForm: HAElement;
  readonly #featuresForm: HAElement;
  readonly #previewForm: HAElement;
  readonly #importPanel: HAElement;
  readonly #importHelper: HAElement;
  readonly #importInputHost: HAElement;
  readonly #importHint: HAElement;
  readonly #importButton: HAElement;
  readonly #hint: HAElement;
  readonly #missingWarning: HAElement;
  readonly #missingWarningText: HAElement;
  readonly #stateList: HAElement;
  #stateEntries: StateEntry[] = [];
  readonly #list: HAElement;
  #entries: ControlEntry[] = [];
  #trackedEntityIds: string[] = [];
  #contentDraft: FormDraft | undefined;
  #editing: EditorEntry | null = null;
  #previewConditions = false;
  #importYamlEditor: HAYamlEditorElement | undefined;
  #importFallback: HTMLTextAreaElement | undefined;
  #importValue: unknown;
  #importFallbackText = "";
  #importHasInput = false;
  #importSyntaxValid = true;
  readonly #pool: ConditionPool;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    this.#pool = new ConditionPool(root);
    root.append(document.importNode(this.#templates.editorTemplate.content, true));
    this.#mainView = requiredElement(root, ".main-view");
    this.#subView = requiredElement(root, ".sub-view");
    this.#backButton = requiredElement(root, ".back-button");
    this.#subTitle = requiredElement(root, ".sub-title");
    this.#subBody = requiredElement(root, ".sub-body");
    this.#statesPanel = requiredElement(root, ".states-panel");
    this.#controlsPanel = requiredElement(root, ".controls-panel");
    this.#form = requiredElement(root, ".content");
    this.#interactionsForm = requiredElement(root, ".interactions");
    this.#featuresForm = requiredElement(root, ".features-form");
    this.#previewForm = requiredElement(root, ".preview-conditions");
    this.#importPanel = requiredElement(root, ".import-tile-panel");
    this.#importHelper = requiredElement(root, ".import-tile-helper");
    this.#importInputHost = requiredElement(root, ".import-tile-input");
    this.#importHint = requiredElement(root, ".import-hint");
    this.#importButton = requiredElement(root, ".import-tile-btn");
    this.#hint = requiredElement(root, ".config-hint");
    this.#missingWarning = requiredElement(root, ".missing-warning");
    this.#missingWarningText = requiredElement(root, ".missing-warning-text");
    this.#form.schema = [];
    this.#interactionsForm.schema = [];
    this.#featuresForm.schema = [];
    this.#previewForm.schema = [];
    this.#stateList = requiredElement(root, ".state-entries");
    this.#list = requiredElement(root, ".entries");
    requiredElement(root, ".states-sortable").addEventListener("item-moved", (event) => {
      event.stopPropagation();
      const { oldIndex, newIndex } = event.detail;
      // The HA component restores the initial DOM order at the end of the drag.
      queueMicrotask(() => this.#moveState(oldIndex, newIndex));
    });
    requiredElement(root, ".controls-sortable").addEventListener("item-moved", (event) => {
      event.stopPropagation();
      const { oldIndex, newIndex } = event.detail;
      queueMicrotask(() => this.#moveControl(oldIndex, newIndex));
    });
    const computeLabel = ({ name }: { name: string }) => localizedFieldLabel(name, this.#hass, this.#lang);
    const computeHelper = ({ name }: { name: string }) => localizedFieldHelper(name, this.#hass);
    this.#form.computeLabel = computeLabel;
    this.#form.computeHelper = computeHelper;
    this.#form.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      if (!this.#config) return;
      const { content_layout: layout, ...config } = event.detail.value;
      if ((layout === "horizontal" || layout === "vertical") && layout !== contentLayout(config)) {
        config.vertical = layout === "vertical";
      }
      if (!Object.hasOwn(config, "states")) config.states = this.#config.states;
      for (const key of interactionKeys) {
        if (this.#config[key] === undefined) delete config[key];
        else config[key] = this.#config[key];
      }
      config.controls = this.#config.controls;
      config.features_position = this.#config.features_position;
      config.features_columns = this.#config.features_columns;
      this.#contentDraft = config;
      this.#publish(config);
    });
    this.#interactionsForm.computeLabel = computeLabel;
    this.#interactionsForm.computeHelper = computeHelper;
    this.#interactionsForm.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      if (!this.#config) return;
      const next = { ...this.#config };
      for (const key of interactionKeys) {
        const value = event.detail.value?.[key];
        if (value === undefined || value === "") delete next[key];
        else next[key] = value;
      }
      this.#publish(next, { preserveFormDraft: !this.#hint.hidden });
    });
    this.#featuresForm.computeLabel = ({ name }) =>
      name === "features_position" || name === "features_columns"
        ? localizedFieldLabel(name, this.#hass, this.#lang)
        : undefined;
    this.#featuresForm.computeHelper = ({ name }) => {
      if (name === "features_position" && this.#config?.vertical) {
        return localizeHa(this.#hass, "ui.panel.lovelace.editor.card.tile.features_position_helper_vertical",
          layoutLabels.verticalHint[this.#lang]);
      }
      return name === "features_columns" ? getStrings(this.#lang).ui.features_columns_helper : undefined;
    };
    this.#featuresForm.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      this.#updateFeaturesForm(event.detail.value);
    });
    this.#previewForm.computeLabel = ({ name }) =>
      name === "preview_conditions" ? getStrings(this.#lang).ui.preview_conditions : undefined;
    this.#previewForm.computeHelper = ({ name }) =>
      name === "preview_conditions" ? getStrings(this.#lang).ui.preview_conditions_helper : undefined;
    this.#previewForm.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      if (!this.#config || !hasConditionalEntries(this.#config)) return;
      const next = Boolean(event.detail.value?.preview_conditions);
      if (next === this.#previewConditions) return;
      this.#previewConditions = next;
      this.#previewForm.data = { preview_conditions: next };
      setLiveConditionPreview(this, this.isConnected && next ? this.#config : undefined);
    });
    requiredElement(root, ".add-state").addEventListener("click", () => {
      if (!this.#config) return;
      const state: StateConfig = { entity: this.#config.entity };
      const entry = this.#insertState(state, { committed: { ...state } });
      this.#publishStates();
      this.#openEntry(entry);
    });
    requiredElement(root, ".add-control").addEventListener("click", () => {
      if (!this.#config) return;
      const entry = this.#insertControl({ type: "native", entity: this.#config.entity }, { kind: "native" });
      this.#syncFeaturesForm();
      this.#syncMissingEntities();
      this.#openEntry(entry);
    });
    this.#backButton.addEventListener("click", () => this.#closeEntry({ restoreFocus: true }));
    this.#setupImportPanel();
    this.#applyLanguage();
  }

  connectedCallback() {
    for (const entry of this.#stateEntries) this.#syncRowVisibility(entry);
    for (const entry of this.#entries) this.#syncRowVisibility(entry);
    if (this.#editing?.scope === "state") this.#editing.syncColors?.();
    if (this.#previewConditions) this.#syncPreviewToggle();
  }

  disconnectedCallback() {
    this.#previewConditions = false;
    this.#previewForm.data = { preview_conditions: false };
    setLiveConditionPreview(this, undefined);
    this.#resetImportPanel();
    this.#importPanel.expanded = false;
    this.#clearRowVisibilityObservers(this.#stateEntries);
    this.#clearRowVisibilityObservers(this.#entries);
  }

  #setupImportPanel() {
    this.#syncImportButton();
    this.#importPanel.addEventListener("expanded-will-change", (event) => {
      if (event.detail.expanded) this.#mountImportInput();
      else this.#resetImportPanel();
    });
    this.#importButton.addEventListener("click", () => this.#importTile());
  }

  #mountImportInput() {
    if (this.#importYamlEditor || this.#importFallback) return;
    this.#clearImportError();
    if (customElements.get("ha-yaml-editor")) {
      const editor = document.createElement("ha-yaml-editor");
      editor.hass = this.#hass;
      editor.autoUpdate = false;
      editor.required = false;
      editor.addEventListener("value-changed", (event) => {
        event.stopPropagation();
        this.#handleYamlImportChange(event.detail);
      });
      this.#importYamlEditor = editor;
      this.#importInputHost.replaceChildren(editor);
    } else {
      const textarea = document.createElement("textarea");
      textarea.className = "import-yaml-fallback";
      textarea.addEventListener("input", () => this.#handleFallbackImportInput(textarea.value));
      this.#importFallback = textarea;
      this.#importInputHost.replaceChildren(textarea);
    }
    this.#localizeImportPanel();
    this.#syncImportButton();
  }

  #handleYamlImportChange(detail: HAYamlEditorEventDetail | undefined) {
    const valid = detail?.isValid !== false;
    this.#importSyntaxValid = valid;
    if (!valid) {
      this.#importHasInput = true;
      this.#importValue = undefined;
      this.#showImportError(detail?.errorMsg || getStrings(this.#lang).errors.invalid_tile_import_syntax);
      this.#syncImportButton();
      return;
    }
    this.#importValue = detail?.value;
    this.#importHasInput = detail?.value !== undefined && detail?.value !== null && detail?.value !== "";
    this.#clearImportError();
    this.#syncImportButton();
  }

  #handleFallbackImportInput(text: string) {
    this.#importFallbackText = text;
    this.#importHasInput = text.trim().length > 0;
    this.#importSyntaxValid = true;
    this.#clearImportError();
    this.#syncImportButton();
  }

  #showImportError(message: string) {
    this.#importHint.textContent = message;
    this.#importHint.hidden = false;
  }

  #clearImportError() {
    this.#importHint.textContent = "";
    this.#importHint.hidden = true;
  }

  #syncImportButton() {
    const disabled = !this.#importHasInput || !this.#importSyntaxValid;
    this.#importButton.disabled = disabled;
    this.#importButton.toggleAttribute("disabled", disabled);
  }

  #resetImportPanel() {
    this.#importYamlEditor = undefined;
    this.#importFallback = undefined;
    this.#importValue = undefined;
    this.#importFallbackText = "";
    this.#importHasInput = false;
    this.#importSyntaxValid = true;
    this.#importInputHost.replaceChildren();
    this.#clearImportError();
    this.#localizeImportPanel();
    this.#syncImportButton();
  }

  #localizeImportPanel() {
    const { ui } = getStrings(this.#lang);
    const root = this.shadowRoot!;
    this.#importPanel.setAttribute("aria-label", ui.import_tile_heading);
    requiredElement(root, ".import-tile-heading").textContent = ui.import_tile_heading;
    this.#importHelper.textContent = this.#importFallback ? ui.import_tile_fallback_helper : ui.import_tile_helper;
    requiredElement(root, ".import-tile-btn-label").textContent = ui.import_tile_action;
    if (this.#importFallback) {
      this.#importFallback.placeholder = ui.import_tile_placeholder;
      this.#importFallback.setAttribute("aria-label", ui.import_tile_heading);
    }
  }

  #importTile() {
    if (this.#importButton.disabled) return;
    try {
      const raw = this.#importFallback
        ? parseTileImportText(this.#importFallbackText, this.#lang)
        : this.#importValue;
      const imported = convertNativeTileConfig(raw, this.#lang);
      this.#applyConfig(imported, { forceRebuild: true });
      this.#resetImportPanel();
      this.#importPanel.expanded = false;
      this.dispatchEvent(new CustomEvent("config-changed", {
        bubbles: true,
        composed: true,
        detail: { config: structuredClone(imported) },
      }));
    } catch (error) {
      this.#showImportError(error instanceof Error ? error.message : String(error));
    }
  }

  #applyLanguage() {
    const { ui } = getStrings(this.#lang);
    const root = this.shadowRoot!;
    this.#statesPanel.setAttribute("aria-label", ui.states_heading);
    requiredElement(root, ".states-heading").textContent = ui.states_heading;
    requiredElement(root, ".add-state-label").textContent = ui.add_state;
    this.#controlsPanel.setAttribute("aria-label", ui.controls_heading);
    requiredElement(root, ".controls-heading").textContent = ui.controls_heading;
    requiredElement(root, ".add-control-label").textContent = ui.add_control;
    this.#backButton.label = localizeHa(this.#hass, "ui.common.back", ui.back)!;
    if (this.#config) {
      this.#form.schema = contentSchema(this.#config, this.#hass, this.#lang);
      this.#interactionsForm.schema = interactionsSchema(this.#config, this.#hass, this.#lang);
    }
    this.#syncStatesPanel();
    this.#syncFeaturesForm();
    this.#previewForm.schema = [{ name: "preview_conditions", selector: { boolean: {} } }];
    this.#syncPreviewToggle();
    this.#localizeImportPanel();
    for (const entry of this.#stateEntries) {
      this.#localizeRowChrome(entry);
      entry.form.schema = stateSchema();
      entry.localizeColors?.();
      this.#describeState(entry, entry.form.data);
    }
    for (const entry of this.#entries) {
      this.#localizeRowChrome(entry);
      entry.form.schema = controlSchema(entry.kind, this.#hass?.services, this.#lang);
      if (entry.featureEditor) entry.featureEditor.label = ui.tile_features;
      this.#describe(entry, entry.form.data);
    }
    this.#syncMissingEntities();
  }

  #localizeRowChrome(entry: EditorEntry) {
    const { scope } = entry;
    const { ui } = getStrings(this.#lang);
    const handle = requiredElement(entry.row, ".handle");
    handle.setAttribute("aria-label", scope === "state" ? ui.reorder_state : ui.reorder_control);
    handle.title = ui.reorder_control_title;
    requiredElement(entry.row, ".missing-badge").textContent = ui.missing_entity_badge;
    requiredElement(entry.row, ".hidden-badge").textContent = ui.hidden_now;
    requiredElement(entry.row, '[data-action="edit"]').label = scope === "state" ? ui.edit_state : ui.edit_control;
    requiredElement(entry.row, '[data-action="duplicate"]').label = scope === "state" ? ui.duplicate_state : ui.duplicate_control;
    requiredElement(entry.row, '[data-action="remove"]').label = localizeHa(this.#hass, "ui.common.remove", ui.remove)!;
  }

  #syncEntryMissingState(entry: EditorEntry, states: HomeAssistant["states"] | undefined) {
    const missing = missingEntities(collectEntryEntityRefs(entry.form.data), states);
    const hasMissing = missing.length > 0;
    const { ui } = getStrings(this.#lang);
    const detailMessage = hasMissing ? ui.missing_entities_warning(missing) : "";
    entry.row.classList.toggle("is-missing", hasMissing);
    const badge = requiredElement(entry.row, ".missing-badge");
    badge.textContent = ui.missing_entity_badge;
    badge.title = detailMessage;
    badge.hidden = !hasMissing;
    const detailHint = requiredElement(entry.detail, ".missing-hint");
    detailHint.textContent = detailMessage;
    detailHint.hidden = !hasMissing;
  }

  #cardEntitySource(): Partial<CardConfig> | undefined {
    if (!this.#contentDraft) return this.#config;
    return {
      ...this.#config,
      entity: this.#contentDraft.entity,
      icon_entity: this.#contentDraft.icon_entity,
      title_entity: this.#contentDraft.title_entity,
    };
  }

  #syncMissingEntities() {
    const states = this.#hass?.states;
    const stateDrafts = this.#stateEntries.map(({ form }) => form.data);
    const controlDrafts = this.#entries.map(({ form }) => form.data);
    this.#trackedEntityIds = collectCardEntityRefs(this.#cardEntitySource(), stateDrafts, controlDrafts);
    const missing = missingEntities(this.#trackedEntityIds, states);
    const hasMissing = missing.length > 0;
    this.#missingWarningText.textContent = hasMissing
      ? getStrings(this.#lang).ui.missing_entities_warning(missing)
      : "";
    this.#missingWarning.hidden = !hasMissing;
    for (const entry of this.#stateEntries) this.#syncEntryMissingState(entry, states);
    for (const entry of this.#entries) this.#syncEntryMissingState(entry, states);
  }

  #syncPreviewToggle() {
    const available = Boolean(this.#config && hasConditionalEntries(this.#config));
    this.#previewForm.hidden = !available;
    if (!available) this.#previewConditions = false;
    this.#previewForm.data = { preview_conditions: this.#previewConditions };
    setLiveConditionPreview(this, this.isConnected && this.#previewConditions ? this.#config : undefined);
  }

  #clearRowVisibilityObserver(entry: EditorEntry) {
    const current = entry.visibilityObserver;
    if (!current) return;
    current.release();
    entry.visibilityObserver = undefined;
  }

  #clearRowVisibilityObservers(entries: readonly EditorEntry[]) {
    for (const entry of entries) {
      this.#clearRowVisibilityObserver(entry);
      if (entry.scope === "state") entry.releaseColors?.();
    }
  }

  #isRowHidden(entry: EditorEntry): boolean {
    if (!this.#hass) return false;
    if (entry.visibilityObserver && !entry.visibilityObserver.visible) return true;
    if (entry.scope !== "state") return false;
    const data = entry.form.data;
    return isEntityId(data.entity) && isStateValueHidden(data, this.#hass.states[data.entity]);
  }

  #updateRowHiddenState(entry: EditorEntry) {
    const hidden = this.#isRowHidden(entry);
    entry.row.classList.toggle("is-hidden", hidden);
    requiredElement(entry.row, ".hidden-badge").hidden = !hidden;
  }

  #syncRowVisibility(entry: EditorEntry) {
    const data = entry.form.data;
    const visibility = data.visibility;
    if (!Array.isArray(visibility) || !visibility.length) {
      this.#clearRowVisibilityObserver(entry);
      this.#updateRowHiddenState(entry);
      return;
    }
    const entity = isEntityId(data.entity) ? data.entity : "";
    const key = JSON.stringify([entity, visibility]);
    if (entry.visibilityObserver?.key !== key) {
      this.#clearRowVisibilityObserver(entry);
      const subscription = this.#pool.watch(visibility, entity, this.#hass, () => this.#updateRowHiddenState(entry));
      entry.visibilityObserver = { key, get visible() { return subscription.visible; }, release: subscription.release };
    }
    this.#updateRowHiddenState(entry);
  }

  #syncStatesPanel() {
    this.#statesPanel.hidden = Boolean(this.#config?.hide_state);
  }

  #updateFeaturesForm(value: FormDraft | undefined) {
    if (!this.#config || !value) return;
    const next: FormDraft = { ...this.#config };
    const nextPosition = this.#config.vertical ? undefined : value.features_position;
    const positionChanged = (nextPosition === "bottom" || nextPosition === "inline") &&
      nextPosition !== featurePosition(this.#config);
    if (positionChanged) next.features_position = nextPosition;
    const nextColumns = Object.hasOwn(value, "features_columns")
      ? parseFeatureColumns(value.features_columns)
      : null;
    const columnsChanged = nextColumns !== null && nextColumns !== this.#config.features_columns;
    if (columnsChanged) next.features_columns = nextColumns;
    if (positionChanged || columnsChanged) {
      this.#publish(next, { preserveFormDraft: !this.#hint.hidden });
    }
  }

  #syncFeaturesForm() {
    const hasItems = this.#entries.length > 0 ||
      (this.#config?.features?.length ?? 0) > 0 ||
      Boolean(this.#config?.features_position) ||
      this.#config?.features_columns !== undefined;
    this.#featuresForm.hidden = !hasItems;
    if (!this.#config) return;
    const disabledOption = this.#config.vertical ? "inline" : undefined;
    this.#featuresForm.schema = [
      layoutSelector("features_position", this.#lang, disabledOption, this.#hass),
      featuresColumnsSelector(this.#lang),
    ];
    this.#featuresForm.data = {
      entity: this.#config.entity,
      features_position: featurePosition(this.#config),
      features_columns: this.#config.features_columns !== undefined ? String(this.#config.features_columns) : "auto",
    };
  }

  #openEntry(entry: EditorEntry) {
    if (this.#editing?.scope === "state") this.#editing.releaseColors?.();
    this.#editing = entry;
    this.#subBody.replaceChildren(entry.detail);
    if (entry.scope === "state") entry.syncColors?.();
    this.#mainView.hidden = true;
    this.#subView.hidden = false;
    if (entry.scope === "control") this.#describe(entry, entry.form.data);
    else this.#describeState(entry, entry.form.data);
    this.#backButton.focus();
  }

  #closeEntry({ restoreFocus = false } = {}) {
    const previous = this.#editing;
    if (previous?.scope === "state") previous.releaseColors?.();
    this.#editing = null;
    this.#subView.hidden = true;
    this.#subBody.replaceChildren();
    this.#mainView.hidden = false;
    if (!previous) return;
    const isState = previous.scope === "state";
    const panel = isState ? this.#statesPanel : this.#controlsPanel;
    const list: readonly EditorEntry[] = isState ? this.#stateEntries : this.#entries;
    panel.expanded = true;
    if (restoreFocus && list.includes(previous)) {
      requiredElement(previous.row, '[data-action="edit"]').focus();
    }
  }

  setConfig(config: unknown) {
    if (this.#config && sameConfig(config, this.#config)) return;
    validateConfig(config, this.#lang);
    this.#applyConfig(config);
  }

  #applyConfig(config: CardConfig, { forceRebuild = false } = {}) {
    const keepStates = !forceRebuild && sameConfig(config.states, this.#config?.states);
    const keepEntries = !forceRebuild && sameConfig(config.controls, this.#config?.controls);
    this.#config = structuredClone(config);
    this.#contentDraft = undefined;
    this.#form.schema = contentSchema(config, this.#hass, this.#lang);
    this.#form.data = contentFormData(config);
    this.#interactionsForm.schema = interactionsSchema(config, this.#hass, this.#lang);
    this.#interactionsForm.data = interactionsFormData(config);
    this.#hint.hidden = true;
    if (!keepStates) {
      if (this.#editing?.scope === "state") this.#closeEntry();
      this.#clearRowVisibilityObservers(this.#stateEntries);
      this.#stateList.replaceChildren();
      this.#stateEntries = [];
      for (const state of config.states ?? []) {
        this.#insertState(structuredClone(state), { committed: structuredClone(state) });
      }
    }
    if (!keepEntries) {
      if (this.#editing?.scope === "control") this.#closeEntry();
      this.#clearRowVisibilityObservers(this.#entries);
      this.#list.replaceChildren();
      this.#entries = [];
      for (const control of config.controls ?? []) {
        this.#insertControl(structuredClone(control), {
          kind: control.type || "button",
          committed: structuredClone(control),
        });
      }
    }
    this.#syncStatesPanel();
    this.#syncFeaturesForm();
    this.#syncPreviewToggle();
    this.#syncMissingEntities();
  }

  set hass(hass: HomeAssistant | undefined) {
    const previous = this.#hass;
    this.#hass = hass;
    const nextLang = resolveLanguage(hass);
    const langChanged = nextLang !== this.#lang;
    const localizeChanged = previous?.localize !== hass?.localize;
    const servicesChanged = previous?.services !== hass?.services;
    const commonChanged = !previous || !hass || commonHassChanged(previous, hass);
    this.#lang = nextLang;
    this.#form.hass = hass;
    this.#interactionsForm.hass = hass;
    this.#featuresForm.hass = hass;
    this.#previewForm.hass = hass;
    if (this.#importYamlEditor) this.#importYamlEditor.hass = hass;
    const refreshed = langChanged || localizeChanged;
    if (refreshed) this.#applyLanguage();
    else if (servicesChanged && this.#config) {
      this.#interactionsForm.schema = interactionsSchema(this.#config, this.#hass, this.#lang);
    }
    if (!refreshed && trackedEntitiesExistenceChanged(this.#trackedEntityIds, previous?.states, hass?.states)) {
      this.#syncMissingEntities();
    }
    this.#pool.update(previous, hass, commonChanged);
    this.#syncStatesHass(previous, hass, refreshed, commonChanged);
    this.#syncControlsHass(previous, hass, refreshed, servicesChanged, commonChanged);
  }

  #syncStatesHass(
    previous: HomeAssistant | undefined,
    hass: HomeAssistant | undefined,
    refreshed: boolean,
    commonChanged: boolean,
  ) {
    for (const entry of this.#stateEntries) {
      this.#syncStateEntryHass(entry, previous, hass, refreshed, commonChanged);
    }
  }

  #syncStateEntryHass(
    entry: StateEntry,
    previous: HomeAssistant | undefined,
    hass: HomeAssistant | undefined,
    refreshed: boolean,
    commonChanged: boolean,
  ) {
    entry.form.hass = hass;
    if (entry.visibilityEditor) entry.visibilityEditor.hass = hass;
    const data = entry.form.data;
    const entity = data.entity;
    const stateChanged = commonChanged || Boolean(entity && previous?.states[entity] !== hass?.states[entity]);
    if (entry === this.#editing) entry.syncColorHass?.(stateChanged);
    const hasValueFilter = Boolean(data.hide_unknown || data.hide_unavailable);
    if ((commonChanged && entry.visibilityObserver) || (hasValueFilter && stateChanged)) {
      this.#updateRowHiddenState(entry);
    }
    if (!refreshed && entityMetaChanged(entity, previous, hass)) {
      this.#describeState(entry, data);
    }
  }

  #syncControlsHass(
    previous: HomeAssistant | undefined,
    hass: HomeAssistant | undefined,
    refreshed: boolean,
    servicesChanged: boolean,
    commonChanged: boolean,
  ) {
    for (const entry of this.#entries) {
      entry.form.hass = hass;
      if (entry.featureEditor) entry.featureEditor.hass = hass;
      if (entry.visibilityEditor) entry.visibilityEditor.hass = hass;
      if (commonChanged && entry.visibilityObserver) this.#updateRowHiddenState(entry);
      if (!refreshed && entry.kind === "toggle" && servicesChanged) {
        entry.form.schema = controlSchema(entry.kind, hass?.services, this.#lang);
      }
      if (!refreshed && entityMetaChanged(entry.form.data.entity, previous, hass)) {
        this.#describe(entry, entry.form.data);
      }
    }
  }

  #bindRowActions<T extends EditorEntry>(entry: T, { entries, list, after, move, onDuplicate, onRemove }: {
    entries: T[];
    list: HAElement;
    after?: T;
    move(from: number, to: number): void;
    onDuplicate(): void;
    onRemove(): void;
  }) {
    const { row, detail } = entry;
    detail.className = `${entry.scope}-detail`;
    const visibilityPanel = requiredElement(detail, ".visibility");
    visibilityPanel.addEventListener("expanded-will-change", (event) => {
      if (event.detail.expanded) {
        this.#attachVisibilityEditor(entry).catch(() => this.#showVisibilityEditorError(entry));
      }
    });
    this.#localizeRowChrome(entry);
    const handle = requiredElement(row, ".handle");
    handle.addEventListener("click", (event) => event.preventDefault());
    handle.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const index = entries.indexOf(entry);
      move(index, index + (event.key === "ArrowUp" ? -1 : 1));
      handle.focus();
    });
    requiredElement(row, '[data-action="edit"]').addEventListener("click", () => this.#openEntry(entry));
    requiredElement(row, '[data-action="duplicate"]').addEventListener("click", () => onDuplicate());
    requiredElement(row, '[data-action="remove"]').addEventListener("click", () => {
      this.#clearRowVisibilityObserver(entry);
      row.remove();
      const index = entries.indexOf(entry);
      if (index !== -1) entries.splice(index, 1);
      if (this.#editing === entry) this.#closeEntry();
      onRemove();
    });
    const afterIndex = after ? entries.indexOf(after) : -1;
    if (after && afterIndex !== -1) {
      entries.splice(afterIndex + 1, 0, entry);
      after.row.after(row);
    } else {
      entries.push(entry);
      list.append(row);
    }
  }

  #insertState(draft: FormDraft, { committed, after }: { committed?: StateConfig; after?: StateEntry } = {}) {
    const row = document.importNode(this.#templates.rowTemplate.content.firstElementChild!, true) as HAElement;
    const detail = document.importNode(this.#templates.detailTemplate.content.firstElementChild!, true) as HAElement;
    const form = requiredElement(detail, "ha-form");
    const entry: StateEntry = { scope: "state", row, detail, form, committed };
    form.hass = this.#hass;
    form.schema = stateSchema();
    form.data = draft;
    form.computeLabel = ({ name }) => {
      if (name === "entity") return localizedFieldLabel("state_entity", this.#hass, this.#lang);
      if (name === "attribute") return localizedFieldLabel("state_attribute", this.#hass, this.#lang);
      if (name === "label") return getStrings(this.#lang).ui.state_label;
      if (name === "hide_unknown") return getStrings(this.#lang).ui.state_hide_unknown;
      if (name === "hide_unavailable") return getStrings(this.#lang).ui.state_hide_unavailable;
      return undefined;
    };
    form.computeHelper = ({ name }) =>
      name === "attribute" ? getStrings(this.#lang).ui.state_attribute_helper : undefined;
    form.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      const { visibility, color, color_rules } = form.data;
      this.#updateStateEntry(entry, { visibility, color, color_rules, ...event.detail.value });
    });
    attachColors(entry, this.#pool, () => this.#lang, (patch) => this.#updateStateEntry(entry, { ...form.data, ...patch }));
    this.#bindRowActions(entry, {
      entries: this.#stateEntries,
      list: this.#stateList,
      after,
      move: (from, to) => this.#moveState(from, to),
      onDuplicate: () => this.#duplicateState(entry),
      onRemove: () => {
        if (entry.committed) this.#publishStates();
        else this.#syncMissingEntities();
      },
    });
    this.#describeState(entry, draft);
    this.#syncRowVisibility(entry);
    return entry;
  }

  #duplicateState(source: StateEntry) {
    if (!this.#config || !this.#stateEntries.includes(source)) return;
    const draft = stateDraft(structuredClone(source.form.data));
    let committed: StateConfig | undefined;
    let errorMessage: string | undefined;
    try {
      validateState(draft, this.#lang);
      committed = structuredClone(draft);
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error);
    }
    const copy = this.#insertState(draft, { committed, after: source });
    if (errorMessage) {
      const hint = requiredElement(copy.detail, ".hint");
      hint.textContent = errorMessage;
      hint.hidden = false;
      this.#syncMissingEntities();
    } else {
      this.#publishStates();
    }
    this.#openEntry(copy);
  }

  #describeState(entry: StateEntry, config: Partial<StateConfig>) {
    const { ui } = getStrings(this.#lang);
    const obj = config.entity && this.#hass?.states[config.entity];
    const name = obj ? this.#hass!.formatEntityName(obj) : config.entity;
    const title = name || config.label || ui.edit_state;
    requiredElement(entry.row, ".feature-title").textContent = title;
    if (this.#editing === entry) {
      this.#subTitle.textContent = title;
    }
    const count = config.visibility?.length ?? 0;
    requiredElement(entry.detail, ".visibility-summary").textContent =
      localizedVisibilityLabel(count, this.#hass, this.#lang)!;
    const description = [config.label, config.attribute, count ? ui.conditional : ""].filter(Boolean).join(" · ");
    const secondary = requiredElement(entry.row, ".secondary");
    secondary.textContent = description;
    secondary.hidden = !description;
  }

  #updateStateEntry(entry: StateEntry, value: FormDraft) {
    if (!this.#stateEntries.includes(entry)) return;
    const state = stateDraft(value);
    if (entry.visibilityEditor) syncVisibilityEditor(entry.visibilityEditor, state);
    const hint = requiredElement(entry.detail, ".hint");
    entry.form.data = state;
    entry.syncColors?.();
    this.#describeState(entry, state);
    this.#syncRowVisibility(entry);
    try {
      validateState(state, this.#lang);
    } catch (error) {
      hint.textContent = (error instanceof Error ? error.message : String(error));
      hint.hidden = false;
      this.#syncMissingEntities();
      return;
    }
    hint.hidden = true;
    entry.committed = structuredClone(state);
    this.#publishStates();
  }

  #moveState(from: number, to: number) {
    if (moveListEntry(this.#stateEntries, from, to)) this.#publishStates();
  }

  #publishStates() {
    const states = this.#stateEntries.flatMap(({ committed }) => (committed ? [structuredClone(committed)] : []));
    this.#publish({ ...this.#config, states }, { preserveFormDraft: !this.#hint.hidden });
  }

  #insertControl(draft: ControlDraft, { kind, committed, after }: {
    kind: ControlKind;
    committed?: ControlConfig;
    after?: ControlEntry;
  }) {
    const row = document.importNode(this.#templates.rowTemplate.content.firstElementChild!, true) as HAElement;
    const detail = document.importNode(this.#templates.detailTemplate.content.firstElementChild!, true) as HAElement;
    const form = requiredElement(detail, "ha-form");
    const entry: ControlEntry = { scope: "control", row, detail, form, kind, committed };
    form.hass = this.#hass;
    form.schema = controlSchema(kind, this.#hass?.services, this.#lang);
    form.data = draft;
    form.computeLabel = ({ name }) =>
      localizedFieldLabel(name === "entity" ? "control_entity" : name, this.#hass, this.#lang);
    form.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      this.#updateEntry(entry, event.detail.value);
    });
    if (kind === "native") this.#attachFeatureEditor(entry, draft);
    this.#bindRowActions(entry, {
      entries: this.#entries,
      list: this.#list,
      after,
      move: (from, to) => this.#moveControl(from, to),
      onDuplicate: () => this.#duplicateControl(entry),
      onRemove: () => {
        this.#syncFeaturesForm();
        if (entry.committed) this.#publishControls();
        else this.#syncMissingEntities();
      },
    });
    this.#describe(entry, draft);
    this.#syncRowVisibility(entry);
    return entry;
  }

  #validateDuplicateControl(copy: ControlEntry, draft: ControlDraft) {
    const features = draft.features ?? [];
    if (copy.featureEditor && isEntityId(draft.entity) && Array.isArray(features) && !features.length) return;
    try {
      validateControl(draft, this.#lang);
      if (draft.type === "native" && copy.featureEditor) {
        validateFeatureSupport(copy.featureEditor, draft, this.#lang);
      }
      copy.committed = structuredClone(draft);
    } catch (error) {
      const hint = requiredElement(copy.detail, ".hint");
      hint.textContent = error instanceof Error ? error.message : String(error);
      hint.hidden = false;
    }
  }

  #duplicateControl(source: ControlEntry) {
    if (!this.#config || !this.#entries.includes(source)) return;
    const draft = controlDraft(structuredClone(source.form.data), source.kind);
    const copy = this.#insertControl(draft, { kind: source.kind, after: source });
    if (source.committed && sameConfig(draft, controlDraft(source.committed, source.kind))) {
      copy.committed = structuredClone(source.committed);
    } else {
      this.#validateDuplicateControl(copy, draft);
    }
    this.#syncFeaturesForm();
    if (copy.committed) this.#publishControls();
    else this.#syncMissingEntities();
    this.#openEntry(copy);
  }

  async #attachVisibilityEditor(entry: EditorEntry) {
    if (entry.visibilityEditor || entry.loadingVisibility) return;
    entry.loadingVisibility = true;
    const ready = await loadVisibilityEditor();
    entry.loadingVisibility = false;
    const entries: readonly EditorEntry[] = entry.scope === "state" ? this.#stateEntries : this.#entries;
    if (!entries.includes(entry) || entry.visibilityEditor) return;
    if (!ready) {
      this.#showVisibilityEditorError(entry);
      return;
    }
    const editor = document.createElement("hui-card-visibility-editor");
    const current = entry.form.data;
    editor.hass = this.#hass;
    editor.entityId = current.entity;
    editor.config = current.visibility?.length ? { visibility: current.visibility } : {};
    editor.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      const next = { ...entry.form.data, visibility: event.detail.value?.visibility };
      if (entry.scope === "state") this.#updateStateEntry(entry, next);
      else this.#updateEntry(entry, next);
    });
    entry.visibilityEditor = editor;
    requiredElement(entry.detail, ".visibility-body").replaceChildren(editor);
  }

  #showVisibilityEditorError(entry: EditorEntry) {
    const hint = document.createElement("div");
    hint.className = "hint";
    hint.textContent = getStrings(this.#lang).errors.visibility_editor_load;
    requiredElement(entry.detail, ".visibility-body").replaceChildren(hint);
  }

  #attachFeatureEditor(entry: ControlEntry, config: ControlDraft) {
    const picker = document.createElement("hui-card-features-editor");
    picker.hass = this.#hass;
    picker.context = { entity_id: config.entity };
    picker.features = config.features ?? [];
    picker.label = getStrings(this.#lang).ui.tile_features;
    entry.featureEditor = picker;
    entry.form.after(picker);

    picker.addEventListener("features-changed", (event) => {
      event.stopPropagation();
      const features = event.detail.features.filter(({ type }) => nativeFeatureType.test(type));
      if (features.length !== event.detail.features.length) return;
      this.#updateEntry(entry, { ...entry.form.data, features });
    });
    picker.addEventListener("edit-detail-element", (event) => {
      event.stopPropagation();
      const { index, elementConfig } = event.detail.subElementConfig;
      this.dispatchEvent(new CustomEvent("edit-sub-element", {
        bubbles: true,
        composed: true,
        detail: {
          type: "feature",
          config: elementConfig,
          context: picker.context,
          saveConfig: (feature: FeatureConfig) => {
            const features = [...picker.features];
            features[index] = feature;
            this.#updateEntry(entry, { ...entry.form.data, features });
          },
        },
      }));
    });
  }

  #describe(entry: ControlEntry, config: ControlDraft) {
    const { controls, ui } = getStrings(this.#lang);
    const { row, detail, kind } = entry;
    const obj = config.entity && this.#hass?.states[config.entity];
    const name = obj ? this.#hass!.formatEntityName(obj) : config.entity;
    const label = config.accessible_label || config.label || name;
    requiredElement(row, ".feature-title").textContent = label || controls[kind];
    if (this.#editing === entry) {
      this.#subTitle.textContent = label || ui.edit_control;
    }
    const features = (Array.isArray(config.features) ? config.features : [])
      .map((feature) => feature?.type)
      .filter(Boolean)
      .map((type) => localizeHa(this.#hass, `ui.panel.lovelace.editor.features.types.${type}.label`, type));
    const count = config.visibility?.length ?? 0;
    const fallback = kind === "native" ? ui.no_features_selected : controls[kind];
    const base = features?.length ? features.join(", ") : fallback;
    const description = count ? `${base} · ${ui.conditional}` : base;
    const secondary = requiredElement(row, ".secondary");
    secondary.textContent = label ? description : "";
    secondary.hidden = !label || !description;
    requiredElement(detail, ".visibility-summary").textContent =
      localizedVisibilityLabel(count, this.#hass, this.#lang)!;
  }

  #clearFeatures(entry: ControlEntry, entity: string, hint: HAElement) {
    hint.hidden = true;
    if (!entry.committed) {
      this.#syncMissingEntities();
      return;
    }
    // Only clear a published control when editing its original entity.
    if (entity !== entry.committed.entity) {
      hint.textContent = getStrings(this.#lang).errors.pending_replacement;
      hint.hidden = false;
      this.#syncMissingEntities();
      return;
    }
    entry.committed = undefined;
    this.#publishControls();
  }

  #updateEntry(entry: ControlEntry, value: FormDraft) {
    if (!this.#entries.includes(entry)) return;
    const control = controlDraft(value, entry.kind);
    const hint = requiredElement(entry.detail, ".hint");
    entry.form.data = control;
    this.#describe(entry, control);
    this.#syncRowVisibility(entry);
    if (entry.visibilityEditor) syncVisibilityEditor(entry.visibilityEditor, control);
    if (entry.featureEditor) {
      const features = syncFeatureEditor(entry.featureEditor, control);
      if (isEntityId(control.entity) && Array.isArray(features) && !features.length) {
        this.#clearFeatures(entry, control.entity, hint);
        return;
      }
    }
    try {
      validateControl(control, this.#lang);
      if (control.type === "native" && entry.featureEditor && (entry.committed?.type !== "native" ||
          control.entity !== entry.committed.entity || !sameConfig(control.features, entry.committed.features))) {
        validateFeatureSupport(entry.featureEditor, control, this.#lang);
      }
    } catch (error) {
      hint.textContent = (error instanceof Error ? error.message : String(error));
      hint.hidden = false;
      this.#syncMissingEntities();
      return;
    }
    hint.hidden = true;
    entry.committed = structuredClone(control);
    this.#publishControls();
  }

  #moveControl(from: number, to: number) {
    if (moveListEntry(this.#entries, from, to)) this.#publishControls();
  }

  #publishControls() {
    const controls = this.#entries.flatMap(({ committed }) => {
      if (!committed) return [];
      const control = structuredClone(committed);
      delete control.row;
      return [control];
    });
    this.#publish({ ...this.#config, controls }, { preserveFormDraft: !this.#hint.hidden });
  }

  #publish(config: FormDraft, { preserveFormDraft = false } = {}) {
    for (const key of Object.keys(config)) {
      if (config[key] === undefined) delete config[key];
    }
    try {
      validateConfig(config, this.#lang);
    } catch (error) {
      this.#hint.textContent = (error instanceof Error ? error.message : String(error));
      this.#hint.hidden = false;
      this.#syncMissingEntities();
      return;
    }
    if (config.entity !== this.#config.entity ||
        config.icon_entity !== this.#config.icon_entity ||
        config.more_info_entity !== this.#config.more_info_entity) {
      this.#interactionsForm.schema = interactionsSchema(config, this.#hass, this.#lang);
    }
    this.#interactionsForm.data = interactionsFormData(config);
    if (!preserveFormDraft) {
      this.#contentDraft = undefined;
      this.#hint.hidden = true;
      if (config.entity !== this.#config.entity ||
          config.title_entity !== this.#config.title_entity ||
          config.icon_entity !== this.#config.icon_entity) {
        this.#form.schema = contentSchema(config, this.#hass, this.#lang);
      }
      this.#form.data = contentFormData(config);
    }
    this.#config = structuredClone(config);
    this.#syncStatesPanel();
    this.#syncFeaturesForm();
    this.#syncPreviewToggle();
    this.#syncMissingEntities();
    this.dispatchEvent(new CustomEvent("config-changed", {
      bubbles: true,
      composed: true,
      detail: { config },
    }));
  }
}
