import type { HAElement } from "../types.ts";

// These selectors address nodes owned by the card's static templates.
export function requiredElement(root: ParentNode, selector: string): HAElement {
  const element = root.querySelector(selector);
  if (!(element instanceof HTMLElement)) throw new Error(`Missing template element: ${selector}`);
  return element as HAElement;
}

export function createEditorTemplates() {
  const editorTemplate = document.createElement("template");
  editorTemplate.innerHTML = `
  <style>
    :host { display: block; }
    [hidden] { display: none !important; }
    .state-colors .panel-content, .color-rule {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .state-colors ha-sortable, .color-conditions { width: 100%; min-width: 0; }
    .active-rule { align-self: center; color: var(--primary-color); }
    .color-rule { margin-block: 8px; }
    .state-colors :is(button, input, select) {
      box-sizing: border-box;
      min-height: 36px;
      max-width: 100%;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #888);
      color: var(--primary-text-color);
      background: var(--card-background-color);
      font: inherit;
    }
    .state-colors :is(input, select) { flex: 1 1 125px; min-width: 0; padding-inline: 8px; }
    .state-colors label { display: grid; gap: 4px; width: 100%; }
    .state-colors input.color-input { border-inline-start-width: 16px; }
    .state-colors button { cursor: pointer; }
    .state-colors .rule-handle { cursor: grab; touch-action: none; }
    .main-view { display: grid; gap: 16px; }
    ha-expansion-panel {
      display: block;
      --expansion-panel-content-padding: 0;
      border-radius: var(--ha-border-radius-md, 12px);
      --ha-card-border-radius: var(--ha-border-radius-md, 12px);
    }
    ha-expansion-panel .panel-content { padding: 12px; }
    ha-expansion-panel > *[slot="header"] {
      margin: 0;
      font-size: inherit;
      font-weight: inherit;
    }
    ha-expansion-panel ha-icon[slot="leading-icon"] {
      color: var(--secondary-text-color);
    }
    .states-body,
    .controls-body { display: flex; flex-direction: column; }
    .state-entries,
    .entries { display: flex; flex-direction: column; }
    .feature { display: flex; align-items: center; }
    .feature .handle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 0;
      background: none;
      padding: 0;
      padding-inline-end: var(--ha-space-2, 8px);
      color: var(--primary-text-color);
      cursor: move;
      cursor: grab;
      touch-action: none;
    }
    .feature .handle > * { pointer-events: none; }
    .feature-content {
      min-height: var(--ha-space-15, 60px);
      font-size: var(--ha-font-size-l, 1rem);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ha-space-2, 8px);
      flex-grow: 1;
      min-width: 0;
      padding-block: 4px;
    }
    .feature-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .feature.is-hidden .feature-text {
      opacity: 0.65;
    }
    .missing-warning {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 8px 12px;
      border-radius: var(--ha-border-radius-md, 12px);
      border: 1px solid color-mix(in srgb, var(--warning-color, #ffa600) 45%, transparent);
      background: color-mix(in srgb, var(--warning-color, #ffa600) 12%, transparent);
      color: var(--primary-text-color);
      font-size: var(--ha-font-size-s, 0.875rem);
      line-height: 1.4;
    }
    .missing-warning ha-icon {
      color: var(--warning-color, #ffa600);
      flex-shrink: 0;
      --mdc-icon-size: 20px;
    }
    .missing-warning-text {
      overflow-wrap: anywhere;
    }
    .row-badges {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 4px;
      min-width: 0;
      max-width: 100%;
    }
    .row-badges:not(:has(> :not([hidden]))) {
      display: none;
    }
    .hidden-badge,
    .missing-badge {
      flex-shrink: 0;
      font-size: var(--ha-font-size-xs, 0.75rem);
      line-height: 1.2;
      border-radius: var(--ha-border-radius-pill, 9999px);
      padding: 2px 8px;
      box-sizing: border-box;
      max-width: 100%;
      overflow-wrap: anywhere;
    }
    .hidden-badge {
      color: var(--secondary-text-color);
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    }
    .missing-badge {
      color: var(--primary-text-color);
      border: 1px solid color-mix(in srgb, var(--warning-color, #ffa600) 60%, transparent);
      background: color-mix(in srgb, var(--warning-color, #ffa600) 16%, transparent);
    }
    .secondary {
      font-size: var(--ha-font-size-s, 0.875rem);
      color: var(--secondary-text-color);
    }
    .edit-icon,
    .duplicate-icon,
    .remove-icon {
      --ha-icon-button-size: var(--ha-space-9, 36px);
      color: var(--secondary-text-color);
      flex-shrink: 0;
    }
    .add-state,
    .add-control {
      align-self: flex-start;
      margin-top: var(--ha-space-2, 8px);
    }
    .features-form {
      display: block;
      margin-top: var(--ha-space-6, 24px);
    }
    .import-tile-body {
      display: grid;
      gap: 12px;
    }
    .import-tile-helper {
      margin: 0;
      font-size: var(--ha-font-size-s, 0.875rem);
      color: var(--secondary-text-color);
      line-height: 1.4;
    }
    .import-yaml-fallback {
      box-sizing: border-box;
      width: 100%;
      min-height: 140px;
      padding: 8px;
      border-radius: 8px;
      border: 1px solid var(--divider-color, #888);
      background: var(--card-background-color);
      color: var(--primary-text-color);
      font-family: var(--code-font-family, monospace);
      font-size: var(--ha-font-size-s, 0.875rem);
      resize: vertical;
    }
    .import-tile-btn {
      justify-self: start;
    }
    .sub-view { display: grid; gap: 16px; }
    .sub-header {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: var(--ha-font-size-l, 1.125rem);
    }
    .back-button { flex-shrink: 0; }
    :host(:dir(rtl)) .back-button ha-icon { transform: scaleX(-1); }
    .sub-title { overflow-wrap: anywhere; }
    .state-detail,
    .control-detail { display: grid; gap: 16px; }
    .visibility-body { display: grid; gap: 8px; }
    .missing-hint {
      color: var(--warning-color, #ffa600);
      font-size: 0.9em;
      overflow-wrap: anywhere;
    }
    .hint { color: var(--error-color, #db4437); font-size: 0.9em; }
  </style>
  <div class="main-view">
    <div class="missing-warning" role="status" hidden>
      <ha-icon icon="mdi:alert-outline" aria-hidden="true"></ha-icon>
      <span class="missing-warning-text"></span>
    </div>
    <ha-form class="content"></ha-form>
    <div class="hint config-hint" role="status" hidden></div>
    <ha-expansion-panel class="states-panel" outlined>
      <ha-icon slot="leading-icon" icon="mdi:format-list-bulleted"></ha-icon>
      <h3 slot="header" class="states-heading"></h3>
      <div class="panel-content states-body">
        <ha-sortable class="states-sortable" handle-selector=".handle">
          <div class="state-entries"></div>
        </ha-sortable>
        <ha-button class="add-state" appearance="filled" size="s">
          <ha-icon slot="start" icon="mdi:plus" aria-hidden="true"></ha-icon>
          <span class="add-state-label"></span>
        </ha-button>
      </div>
    </ha-expansion-panel>
    <ha-form class="interactions"></ha-form>
    <ha-expansion-panel class="controls-panel" outlined>
      <ha-icon slot="leading-icon" icon="mdi:list-box"></ha-icon>
      <h3 slot="header" class="controls-heading"></h3>
      <div class="panel-content controls-body">
        <ha-sortable class="controls-sortable" handle-selector=".handle">
          <div class="entries"></div>
        </ha-sortable>
        <ha-button class="add-control" appearance="filled" size="s">
          <ha-icon slot="start" icon="mdi:plus" aria-hidden="true"></ha-icon>
          <span class="add-control-label"></span>
        </ha-button>
        <ha-form class="features-form" hidden></ha-form>
      </div>
    </ha-expansion-panel>
    <ha-form class="preview-conditions" hidden></ha-form>
    <ha-expansion-panel class="import-tile-panel" outlined>
      <ha-icon slot="leading-icon" icon="mdi:import"></ha-icon>
      <h3 slot="header" class="import-tile-heading"></h3>
      <div class="panel-content import-tile-body">
        <p class="import-tile-helper"></p>
        <div class="import-tile-input"></div>
        <div class="hint import-hint" role="status" hidden></div>
        <ha-button class="import-tile-btn" appearance="filled" size="s" disabled>
          <ha-icon slot="start" icon="mdi:import" aria-hidden="true"></ha-icon>
          <span class="import-tile-btn-label"></span>
        </ha-button>
      </div>
    </ha-expansion-panel>
  </div>
  <div class="sub-view" hidden>
    <div class="sub-header">
      <ha-icon-button class="back-button">
        <ha-icon icon="mdi:chevron-left" aria-hidden="true"></ha-icon>
      </ha-icon-button>
      <span class="sub-title"></span>
    </div>
    <div class="sub-body"></div>
  </div>
`;

  const rowTemplate = document.createElement("template");
  rowTemplate.innerHTML = `
  <div class="feature">
    <button type="button" class="handle">
      <ha-icon icon="mdi:drag-horizontal-variant" aria-hidden="true"></ha-icon>
    </button>
    <div class="feature-content">
      <div class="feature-text">
        <span class="feature-title"></span>
        <span class="secondary"></span>
      </div>
      <div class="row-badges">
        <span class="missing-badge" hidden></span>
        <span class="hidden-badge" hidden></span>
      </div>
    </div>
    <ha-icon-button class="edit-icon" data-action="edit">
      <ha-icon icon="mdi:pencil" aria-hidden="true"></ha-icon>
    </ha-icon-button>
    <ha-icon-button class="duplicate-icon" data-action="duplicate">
      <ha-icon icon="mdi:content-copy" aria-hidden="true"></ha-icon>
    </ha-icon-button>
    <ha-icon-button class="remove-icon" data-action="remove">
      <ha-icon icon="mdi:delete" aria-hidden="true"></ha-icon>
    </ha-icon-button>
  </div>
`;

  const detailTemplate = document.createElement("template");
  detailTemplate.innerHTML = `
  <div>
    <ha-form></ha-form>
    <ha-expansion-panel class="visibility" outlined>
      <ha-icon slot="leading-icon" icon="mdi:eye"></ha-icon>
      <h3 slot="header" class="visibility-summary"></h3>
      <div class="panel-content visibility-body"></div>
    </ha-expansion-panel>
    <div class="missing-hint" role="status" hidden></div>
    <div class="hint" role="status" hidden></div>
  </div>
`;

  return { editorTemplate, rowTemplate, detailTemplate };
}
