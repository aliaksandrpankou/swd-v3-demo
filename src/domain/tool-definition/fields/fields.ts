// Form fields of a tool definition: which of them are active in an age group, and whether the answers
// given for that group are acceptable. Pure functions over the parsed definition.
//
// The generic answer screen of INC-004 (`domain/answers`) works on whole numbers and fixed items only, so
// it is left as it is; this module covers the full field model (decimal steps, text, dates).

import { parseCalendarDate } from "../../age";
import type { FieldDefinition, ToolDefinition } from "../schema";

/** What a field accepts: a number, a string, or a list of option values. `null`/`undefined` = empty. */
export type AnswerEntry = number | string | readonly string[] | null | undefined;
export type AnswerMap = Readonly<Record<string, AnswerEntry>>;
export type ValidAnswer = number | string | readonly string[];

export type FieldErrorCode =
  | "age-group" // the age group is not one of the definition
  | "unknown" // no such field
  | "inactive" // the field is not active in this age group
  | "required"
  | "type"
  | "range"
  | "step"
  | "option"
  | "exclusive"
  | "date"
  | "step-partial"; // a skippable step is filled in part: it is skipped as a whole or filled as a whole

export interface FieldError {
  /** Empty for an error that belongs to no field (`age-group`); the step id for `step-partial`. */
  readonly fieldId: string;
  readonly code: FieldErrorCode;
}

export type ValidationResult =
  | { readonly ok: true; readonly answers: Readonly<Record<string, ValidAnswer>> }
  | { readonly ok: false; readonly errors: readonly FieldError[] };

/** Every field of the definition: the metric first, then the form steps, in document order. */
function allFields(definition: ToolDefinition): FieldDefinition[] {
  return [...definition.metric.fields, ...definition.form.steps.flatMap((step) => step.fields)];
}

function isActive(field: FieldDefinition, ageGroup: string): boolean {
  return field.activeWhen === undefined || field.activeWhen.ageGroup.includes(ageGroup);
}

/** The fields that are shown and counted in the age group. A field without `activeWhen` is always active. */
export function resolveActiveFields(definition: ToolDefinition, ageGroup: string): FieldDefinition[] {
  return allFields(definition).filter((field) => isActive(field, ageGroup));
}

/** Whether the metric answer of `showWhen` is the one the field waits for (a list: among the chosen). */
function isShown(field: FieldDefinition, answers: AnswerMap): boolean {
  const condition = field.showWhen;
  if (!condition) return true;
  const value = Object.hasOwn(answers, condition.field) ? answers[condition.field] : undefined;
  return Array.isArray(value) ? value.includes(condition.equals) : value === condition.equals;
}

function isEmpty(value: AnswerEntry): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  return Array.isArray(value) && value.length === 0;
}

/** Steps are counted from `min` (as an HTML number input does), with a tolerance for binary rounding. */
function isOnStep(value: number, min: number, step: number): boolean {
  const steps = (value - min) / step;
  return Math.abs(steps - Math.round(steps)) < 1e-9;
}

function checkValue(field: FieldDefinition, value: number | string | readonly string[]): FieldErrorCode | null {
  switch (field.kind) {
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) return "type";
      if (value < field.min || value > field.max) return "range";
      return isOnStep(value, field.min, field.step) ? null : "step";
    case "singleChoice":
      if (typeof value !== "string") return "type";
      return field.options.some((o) => o.value === value) ? null : "option";
    case "multiChoice": {
      if (!Array.isArray(value)) return "type";
      const known = new Set(field.options.map((o) => o.value));
      if (!value.every((v) => known.has(v)) || new Set(value).size !== value.length) return "option";
      const exclusive = field.options.some((o) => o.excludesOthers && value.includes(o.value));
      return exclusive && value.length > 1 ? "exclusive" : null;
    }
    case "text":
      return typeof value === "string" ? null : "type";
    case "date":
      if (typeof value !== "string") return "type";
      return parseCalendarDate(value) ? null : "date";
  }
}

/**
 * Checks the answers for an age group: range, step, required, exclusive option, option membership and
 * date shape. Fields that are inactive in the group accept no answer and are never required. Empty
 * answers of optional fields are dropped from the result. Every problem is reported, not only the first.
 */
export function validateAnswers(definition: ToolDefinition, ageGroup: string, answers: AnswerMap): ValidationResult {
  if (!definition.ageGroups.some((group) => group.id === ageGroup)) {
    return { ok: false, errors: [{ fieldId: "", code: "age-group" }] };
  }
  const fields = allFields(definition);
  const errors: FieldError[] = [];
  const valid: Record<string, ValidAnswer> = {};

  for (const id of Object.keys(answers)) {
    if (!fields.some((field) => field.id === id)) errors.push({ fieldId: id, code: "unknown" });
  }

  for (const field of fields) {
    const value = Object.hasOwn(answers, field.id) ? answers[field.id] : undefined;
    if (!isActive(field, ageGroup) || !isShown(field, answers)) {
      if (!isEmpty(value)) errors.push({ fieldId: field.id, code: "inactive" });
      continue;
    }
    if (isEmpty(value)) {
      if (field.required) errors.push({ fieldId: field.id, code: "required" });
      continue;
    }
    const code = checkValue(field, value as ValidAnswer);
    if (code) errors.push({ fieldId: field.id, code });
    else valid[field.id] = value as ValidAnswer;
  }

  for (const step of definition.form.steps) {
    if (!step.skippable) continue;
    const active = step.fields.filter((field) => isActive(field, ageGroup) && isShown(field, answers));
    const filled = active.filter((field) => !isEmpty(Object.hasOwn(answers, field.id) ? answers[field.id] : undefined)).length;
    if (filled > 0 && filled < active.length) errors.push({ fieldId: step.id, code: "step-partial" });
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, answers: valid };
}
