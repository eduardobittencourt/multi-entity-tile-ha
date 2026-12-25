import type { VisibilityCondition } from "./types.ts";

export const colorNames = [
  "primary", "accent", "secondary", "success", "warning", "error", "info",
  "red", "pink", "purple", "deep-purple", "indigo", "blue", "light-blue", "cyan", "teal",
  "green", "light-green", "lime", "yellow", "amber", "orange", "deep-orange", "brown", "grey",
  "blue-grey", "black", "white",
] as const;
export type StateColor = typeof colorNames[number] | `#${string}`;
type Operands = {
  conditions: VisibilityCondition[];
  eq: string | number | boolean;
  ne: string | number | boolean;
  contains: string;
  below: number;
  above: number;
  gte: number;
  lte: number;
  between: [number, number];
};
export type Operator = keyof Operands;
export type ColorRule = { color: StateColor } & {
  [K in Operator]: Pick<Operands, K> & Partial<Record<Exclude<Operator, K>, never>>
}[Operator];

const names = new Set<string>(colorNames);
export function validColor(value: unknown): value is StateColor {
  return typeof value === "string" && (names.has(value) || /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value));
}

function scalar(value: unknown): value is number | string | boolean {
  return typeof value === "boolean" || typeof value === "string" || Number.isFinite(value);
}

export function validRule(rule: unknown): rule is ColorRule {
  if (!rule || typeof rule !== "object" || Array.isArray(rule)) return false;
  const record = rule as Record<string, unknown>;
  const keys = Object.keys(record).filter((k) => k !== "color");
  if (!validColor(record.color) || keys.length !== 1) return false;
  const op = keys[0]!;
  const value = record[op];
  switch (op) {
    case "conditions": return Array.isArray(value) && value.length > 0 &&
      value.every((item) => item && typeof item === "object" && !Array.isArray(item));
    case "eq": case "ne": return scalar(value) && value !== "";
    case "contains": return typeof value === "string" && !!value;
    case "below": case "above": case "lte": case "gte": return Number.isFinite(value);
    case "between": return Array.isArray(value) && value.length === 2 &&
      Number.isFinite(value[0]) && Number.isFinite(value[1]) && value[0] <= value[1];
    default: return false;
  }
}

export function decimal(value: unknown) {
  if (typeof value === "number") return value;
  return typeof value === "string" && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())
    ? Number(value) : Number.NaN;
}

function compareEquality(value: unknown, expected: string | number | boolean, positive: boolean) {
  if (typeof expected !== "number") return (String(value) === String(expected)) === positive;
  const current = decimal(value);
  return Number.isFinite(current) && (current === expected) === positive;
}

function matches(rule: ColorRule, value: unknown) {
  if (!scalar(value)) return false;
  if (rule.contains !== undefined) return String(value).includes(rule.contains);
  const expected = rule.eq ?? rule.ne;
  if (expected !== undefined) return compareEquality(value, expected, rule.eq !== undefined);
  const n = decimal(value);
  if (!Number.isFinite(n)) return false;
  if (rule.below !== undefined) return n < rule.below;
  if (rule.above !== undefined) return n > rule.above;
  if (rule.gte !== undefined) return n >= rule.gte;
  if (rule.lte !== undefined) return n <= rule.lte;
  return rule.between && rule.between[0] <= n && n <= rule.between[1];
}

const defaults: Record<typeof colorNames[number], string> = {
  primary: "#03a9f4", accent: "#ff9800", secondary: "#727272", success: "#4caf50", warning: "#ff9800",
  error: "#db4437", info: "#039be5", red: "#f44336", pink: "#e91e63", purple: "#9c27b0",
  "deep-purple": "#673ab7", indigo: "#3f51b5", blue: "#2196f3", "light-blue": "#03a9f4",
  cyan: "#00bcd4", teal: "#009688", green: "#4caf50", "light-green": "#8bc34a", lime: "#cddc39",
  yellow: "#ffeb3b", amber: "#ffc107", orange: "#ff9800", "deep-orange": "#ff5722", brown: "#795548",
  grey: "#9e9e9e", "blue-grey": "#607d8b", black: "#000000", white: "#ffffff",
};

function paletteName(value: string): value is typeof colorNames[number] {
  return names.has(value);
}

export function cssColor(color: unknown) {
  if (!validColor(color)) return "";
  if (!paletteName(color)) return color;
  const variable = color === "secondary" ? "secondary-text" : color;
  return `var(--${variable}-color, ${defaults[color]})`;
}

export function activeColorRule(rules: ColorRule[] | undefined, value: unknown, results?: readonly boolean[]) {
  if (value === undefined) return -1;
  return rules?.findIndex((rule, index) => rule.conditions ? results?.[index] === true : matches(rule, value)) ?? -1;
}

export function stateColor(state: { color?: StateColor; color_rules?: ColorRule[] }, value: unknown, results?: readonly boolean[]) {
  const index = activeColorRule(state.color_rules, value, results);
  return cssColor(state.color_rules?.[index]?.color ?? state.color);
}
