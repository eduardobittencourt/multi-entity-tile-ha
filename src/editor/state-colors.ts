import type { FormDraft, HAElement, Language, StateEntry } from "../types.ts";
import { colorNames, cssColor, decimal, type Operator } from "../state-colors.ts";
import { getStrings } from "../localization.ts";

type RuleDraft = Record<string, unknown>;
type Update = (draft: FormDraft) => void;
const operators: Operator[] = ["eq", "ne", "below", "above", "lte", "gte", "between", "contains"];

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

function renderColors(body: HTMLElement, draft: FormDraft, lang: Language, update: Update) {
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
    save();
    list.replaceChildren(...rules.map((rule, index) => row(rule, index)));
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
      rules[index] = { color: rule.color, [select.value]: select.value === "between" ? ["", ""] : "" };
      refresh();
      list.children[index]?.querySelector("select")?.focus();
    });
    el.append(handle, select, ...values(rule, op, lang, save),
      colorInput(ui.color_rule, rule.color, (value) => { rule.color = value; save(); }),
      action("duplicate-rule", ui.color_duplicate, () => {
        rules.splice(index + 1, 0, structuredClone(rule));
        refresh();
      }),
      action("remove-rule", ui.remove, () => {
        rules.splice(index, 1);
        refresh();
      }));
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

export function attachColors(entry: StateEntry, language: () => Language, update: Update) {
  const panel = document.createElement("ha-expansion-panel") as HAElement;
  panel.className = "state-colors";
  panel.setAttribute("outlined", "");
  const header = document.createElement("h3");
  header.slot = "header";
  const body = document.createElement("div");
  body.className = "panel-content";
  panel.append(header, body);
  entry.form.after(panel);
  const render = () => renderColors(body, entry.form.data, language(), update);
  panel.addEventListener("expanded-will-change", (event) => {
    if (event.detail.expanded && !body.childElementCount) render();
  });
  entry.localizeColors = () => {
    header.textContent = getStrings(language()).ui.color_heading;
    if (body.childElementCount) render();
  };
  entry.localizeColors();
}
