import type { ConditionPool } from "../visibility/pool.ts";
import { displayedValue, isEntityId, sameConfig } from "../config.ts";
import { loadVisibilityEditor } from "./visibility-loader.ts";
import type { VisibilityCondition, FormDraft, HAElement, Language, StateEntry } from "../types.ts";
import { validRule, activeColorRule, colorNames, cssColor, decimal, type Operator } from "../state-colors.ts";
import { getStrings } from "../localization.ts";

type RuleDraft = Record<string, unknown>;
type Update = (draft: FormDraft) => void;
const operators: Operator[] = ["eq", "ne", "below", "above", "lte", "gte", "between", "contains", "conditions"];

function action(name: string, label: string, click?: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = name;
  button.textContent = label;
  if (click) button.addEventListener("click", click);
  return button;
}

function input(label: string, value: unknown, change: (value: string) => void) {
  const field = document.createElement("input");
  field.placeholder = label;
  field.setAttribute("aria-label", label);
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    field.value = String(value);
  }
  field.addEventListener("input", () => change(field.value));
  return field;
}

function colorInput(label: string, value: unknown, change: (value: string) => void) {
  const field = input(label, value, change);
  const preview = () => { field.style.borderInlineStartColor = cssColor(field.value); };
  field.addEventListener("input", preview);
  preview();
  field.setAttribute("list", "state-palette");
  field.className = "color-input";
  return field;
}

function numericDraft(value: string) {
  const number = decimal(value);
  return Number.isFinite(number) ? number : value;
}

// The marker survives structuredClone and fails validation until the number is complete.
function numericField(label: string, operand: unknown, update: (value: unknown) => void) {
  const text = operand && typeof operand === "object" && "numericText" in operand ? operand.numericText : operand;
  return input(label, text, (value) => {
    const parsed = numericDraft(value);
    update(typeof parsed === "number" ? parsed : { numericText: value });
  });
}

function values(rule: RuleDraft, op: Operator, lang: Language, save: () => void) {
  const { ui } = getStrings(lang);
  if (op === "between") {
    const pair = rule[op] as unknown[];
    return [ui.color_min, ui.color_max].map((label, i) => input(label, pair[i], (value) => {
      pair[i] = numericDraft(value);
      save();
    }));
  }
  const operand = rule[op];
  const equality = op === "eq" || op === "ne";
  const text = op === "contains" || (equality && (typeof operand === "string" || typeof operand === "boolean"));
  const field = text ? input : numericField;
  return [field(ui.color_value, operand, (value: unknown) => {
    rule[op] = value;
    save();
  })];
}

async function attachConditions(container: HTMLElement, entry: StateEntry, rule: RuleDraft, save: () => void, lang: Language) {
  const ready = await loadVisibilityEditor();
  if (!entry.detail.contains(container)) return;
  if (!ready) {
    container.textContent = getStrings(lang).errors.visibility_editor_load;
    return;
  }
  const picker = document.createElement("hui-card-visibility-editor");
  picker.entityId = entry.form.data.entity;
  picker.hass = entry.form.hass;
  picker.config = { visibility: structuredClone(rule.conditions as VisibilityCondition[]) };
  picker.addEventListener("value-changed", (event) => {
    event.stopPropagation();
    if (!entry.detail.contains(picker)) return;
    rule.conditions = structuredClone(event.detail.value?.visibility ?? []);
    if (!sameConfig(picker.config.visibility, rule.conditions)) {
      picker.config = { visibility: event.detail.value?.visibility ?? [] };
    }
    save();
  });
  container.append(picker);
}

function newOperand(op: string) {
  if (op === "between") return ["", ""];
  return op === "conditions" ? [] : "";
}

function renderColors(body: HTMLElement, entry: StateEntry, lang: Language, update: Update) {
  const draft = entry.form.data;
  const { ui } = getStrings(lang);
  const palette = document.createElement("datalist");
  palette.id = "state-palette";
  for (const name of colorNames) palette.append(new Option(name, name));
  const sortable = document.createElement("ha-sortable") as HAElement;
  sortable.setAttribute("handle-selector", ".rule-handle");
  const list = document.createElement("div");
  sortable.append(list);
  const rules: RuleDraft[] = (draft.color_rules ?? []).map((rule) => structuredClone(rule));
  const base = colorInput(ui.color_default, draft.color, () => save());
  function save() {
    // Keep incomplete rows in the form draft until validateState accepts the whole entry.
    update({ color: base.value || undefined, color_rules: rules.length ? structuredClone(rules) : undefined } as FormDraft);
  }
  function refresh() {
    list.replaceChildren(...rules.map((rule, index) => row(rule, index)));
    save();
  }
  function move(from: number, to: number) {
    const item = rules[from];
    if (!item || !rules[to] || from === to) return;
    rules.splice(from, 1);
    rules.splice(to, 0, item);
    refresh();
    list.children[to]?.querySelector("button")?.focus();
  }
  sortable.addEventListener("item-moved", (event) => {
    event.stopPropagation();
    const { oldIndex, newIndex } = event.detail;
    queueMicrotask(() => move(oldIndex, newIndex));
  });
  function row(rule: RuleDraft, index: number) {
    const el = document.createElement("div");
    el.className = "color-rule";
    const handle = action("rule-handle", "↕");
    handle.setAttribute("aria-label", ui.color_move);
    handle.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      move(index, index + (event.key === "ArrowUp" ? -1 : 1));
    });
    const op = operators.find((key) => Object.hasOwn(rule, key))!;
    const select = document.createElement("select");
    select.setAttribute("aria-label", ui.color_operator);
    for (const key of operators) select.append(new Option(ui[key], key));
    select.value = op;
    select.addEventListener("change", () => {
      rules[index] = { color: rule.color, [select.value]: newOperand(select.value) };
      refresh();
      list.children[index]?.querySelector("select")?.focus();
    });
    const active = document.createElement("span");
    active.className = "active-rule";
    active.textContent = ui.color_active;
    active.hidden = true;
    el.append(handle, select);
    if (op !== "conditions") el.append(...values(rule, op, lang, save));
    el.append(active,
      colorInput(ui.color_rule, rule.color, (value) => { rule.color = value; save(); }),
      action("duplicate-rule", ui.color_duplicate, () => {
        rules.splice(index + 1, 0, structuredClone(rule));
        refresh();
      }),
      action("remove-rule", ui.remove, () => {
        rules.splice(index, 1);
        refresh();
      }));
    if (op === "conditions") {
      const container = document.createElement("div");
      container.className = "color-conditions";
      el.append(container);
      void attachConditions(container, entry, rule, save, lang);
    }
    return el;
  }
  list.append(...rules.map((rule, index) => row(rule, index)));
  const label = document.createElement("label");
  label.append(ui.color_default, base);
  body.replaceChildren(palette, label, sortable, action("add-rule", ui.color_add, () => {
    rules.push({ eq: "", color: "" });
    refresh();
    list.lastElementChild?.querySelector("select")?.focus();
  }));
}

function bindActiveRule(entry: StateEntry, body: HTMLElement, pool: ConditionPool) {
  let subscriptions: (ReturnType<ConditionPool["watch"]> | undefined)[] = [];
  let key: string | undefined;
  function refreshActive() {
    const { entity, color_rules: rules, attribute } = entry.form.data;
    const hass = entry.form.hass;
    const value = entity ? displayedValue({ attribute }, hass?.states[entity]) : undefined;
    const active = hass && rules?.every(validRule)
      ? activeColorRule(rules, value, subscriptions.map((item) => !!item?.visible)) : -1;
    body.querySelectorAll<HTMLElement>(".active-rule").forEach((badge, index) => {
      if (badge.hidden === (index === active)) badge.hidden = index !== active;
    });
  }
  function clear() {
    for (const item of subscriptions) item?.release();
    subscriptions = [];
    key = undefined;
  }
  entry.releaseColors = () => {
    clear();
    entry.syncColorHass = undefined;
  };
  function syncHass(valueChanged: boolean) {
    for (const picker of body.querySelectorAll("hui-card-visibility-editor")) picker.hass = entry.form.hass;
    if (valueChanged) refreshActive();
  }
  entry.syncColors = () => {
    if (!body.isConnected || !body.childElementCount) return;
    const { entity, color_rules: rules } = entry.form.data;
    entry.syncColorHass = syncHass;
    for (const picker of body.querySelectorAll("hui-card-visibility-editor")) {
      if (picker.entityId !== entity) picker.entityId = entity;
      if (picker.hass !== entry.form.hass) picker.hass = entry.form.hass;
    }
    const groups = rules?.map((rule) => validRule(rule) ? rule.conditions : undefined) ?? [];
    const next = JSON.stringify([entity, groups]);
    if (next !== key) {
      clear();
      key = next;
      if (isEntityId(entity)) {
        subscriptions = groups.map((conditions) =>
          conditions && pool.watch(conditions, entity, entry.form.hass, () => refreshActive()));
      }
    }
    refreshActive();
  };
}

export function attachColors(entry: StateEntry, pool: ConditionPool, language: () => Language, update: Update) {
  const panel = document.createElement("ha-expansion-panel") as HAElement;
  panel.className = "state-colors";
  panel.setAttribute("outlined", "");
  const header = document.createElement("h3");
  header.slot = "header";
  const body = document.createElement("div");
  body.className = "panel-content";
  panel.append(header, body);
  entry.form.after(panel);
  const render = () => {
    if (!entry.syncColors) bindActiveRule(entry, body, pool);
    renderColors(body, entry, language(), update);
    entry.syncColors?.();
  };
  panel.addEventListener("expanded-will-change", (event) => {
    if (!event.detail.expanded) {
      entry.releaseColors?.();
      body.replaceChildren();
    } else if (!body.childElementCount) render();
  });
  entry.localizeColors = () => {
    header.textContent = getStrings(language()).ui.color_heading;
    if (body.childElementCount) render();
  };
  entry.localizeColors();
}
