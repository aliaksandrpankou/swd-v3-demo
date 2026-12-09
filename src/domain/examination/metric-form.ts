// The metric form (metryczka) of a tool, built from `metric.fields` of its definition (INC-004
// criteria 5-9, now for any tool). The date and sex rules, the age and its range are the INC-002 rules
// (validateDemographics); the engine reads three metric fields by their ids: `sex`, `birthDate` and
// `examinationDate`. Every other text, date or choice field is taken as the definition describes it.
// An age outside the range of the age groups is reported at the field `age`, with its own message.

import { ageGroupFor, compareCalendarDates, parseAgeMonths, parseCalendarDate, type Age, type AgeRange, type CalendarDate } from "../age";
import type { FieldDefinition, ToolDefinition, ToolVersion } from "../tool-definition";
import { validateDemographics, type Demographics, type DemographicsError, type Sex } from "./demographics";

/** What the form sends: raw strings by field id. Never trusted. */
export type MetricFormInput = Readonly<Record<string, string>>;

export type MetricFormError =
  | DemographicsError
  | { readonly code: "too-long"; readonly max: number }
  /** An option that is not offered, or a choice that breaks "excludes the others". */
  | { readonly code: "invalid-option" }
  /** A value for a field that is not shown (its condition or its age group does not hold). */
  | { readonly code: "not-shown" };

/** By field id; an age outside the tool's range is reported at `age`. */
export type MetricFormErrors = Readonly<Record<string, MetricFormError | undefined>>;

/** The ids the engine reads from the metric of every tool. */
export const DEMOGRAPHIC_FIELD_IDS = ["sex", "birthDate", "examinationDate"] as const;

/**
 * The metric values other than sex and the two dates, by field id: a trimmed text, the value of the chosen
 * option, a date as `YYYY-MM-DD`, or the chosen options of a multiple-choice field joined by commas.
 */
export type MetricDetails = Readonly<Record<string, string>>;

export interface MetricFormContext {
  readonly version: ToolVersion;
  readonly today: CalendarDate;
  /** Upper bound on a typed text. */
  readonly textMaxLength: number;
}

export type MetricFormResult =
  | { readonly ok: true; readonly value: { readonly demographics: Demographics; readonly details: MetricDetails } }
  | { readonly ok: false; readonly errors: MetricFormErrors };

const isDemographic = (id: string): boolean => (DEMOGRAPHIC_FIELD_IDS as readonly string[]).includes(id);

function ageOf(text: string): Age {
  const months = parseAgeMonths(text);
  if (months === null) throw new Error(`Not an age: ${text}`);
  return { years: Math.floor(months / 12), months: months % 12 };
}

/** The youngest and the oldest age of the definition's age groups: what the examination accepts. */
export function ageRangeOf(definition: ToolDefinition): AgeRange {
  const months = (text: string) => parseAgeMonths(text) ?? 0;
  const from = definition.ageGroups.reduce((a, g) => (months(g.from) < months(a.from) ? g : a));
  const to = definition.ageGroups.reduce((a, g) => (months(g.to) > months(a.to) ? g : a));
  return { min: ageOf(from.from), max: ageOf(to.to) };
}

/** The age group of an age; the examination accepts only ages inside the groups, so a miss is a defect. */
export function ageGroupIdOf(definition: ToolDefinition, age: Age): string {
  const group = ageGroupFor(age, definition.ageGroups);
  if (!group.ok) throw new Error(`The age is outside the age groups of ${definition.slug}.`);
  return group.group.id;
}

function requireDemographicFields(definition: ToolDefinition): void {
  for (const id of DEMOGRAPHIC_FIELD_IDS) {
    if (!definition.metric.fields.some((field) => field.id === id)) {
      throw new Error(`The metric of ${definition.slug} has no field "${id}", which every examination needs.`);
    }
  }
}

function readText(field: FieldDefinition, text: string, max: number): string | MetricFormError | null {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (trimmed === "") return field.required ? { code: "required" } : null;
  return trimmed.length > max ? { code: "too-long", max } : trimmed;
}

function readChoice(field: Extract<FieldDefinition, { kind: "singleChoice" }>, text: string): string | MetricFormError | null {
  const option = field.options.find((candidate) => candidate.value === text);
  if (option) return option.value;
  return field.required ? { code: "required" } : null;
}

function readDate(field: FieldDefinition, text: string, today: CalendarDate): string | MetricFormError | null {
  const trimmed = text.trim();
  if (trimmed === "") return field.required ? { code: "required" } : null;
  const date = parseCalendarDate(trimmed);
  if (!date) return { code: "invalid-date" };
  return compareCalendarDates(date, today) > 0 ? { code: "examination-in-future" } : trimmed;
}

/** The chosen options come as one text, separated by commas, in any order; they are kept in the options' order. */
function readMultiChoice(field: Extract<FieldDefinition, { kind: "multiChoice" }>, text: string): string | MetricFormError | null {
  const chosen = splitList(text);
  if (chosen.length === 0) return field.required ? { code: "required" } : null;
  const known = new Set(field.options.map((o) => o.value));
  if (!chosen.every((value) => known.has(value)) || new Set(chosen).size !== chosen.length) return { code: "invalid-option" };
  const exclusive = field.options.some((o) => o.excludesOthers && chosen.includes(o.value));
  if (exclusive && chosen.length > 1) return { code: "invalid-option" };
  return field.options
    .filter((o) => chosen.includes(o.value))
    .map((o) => o.value)
    .join(",");
}

function splitList(text: string): string[] {
  return text
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

/** Whether the `showWhen` condition of a field holds for the form's raw values. */
function isShown(field: FieldDefinition, text: (id: string) => string): boolean {
  const condition = field.showWhen;
  return !condition || splitList(text(condition.field)).includes(condition.equals);
}

/**
 * Checks the metric form. Required fields must be filled; the age is computed and must be within the
 * range of the age groups. A field with `showWhen` is shown, and counted, only while its condition holds;
 * one with `activeWhen` only in its age groups. Besides the three demographic fields: text, date,
 * single-choice and multiple-choice fields.
 */
export function validateMetricForm(definition: ToolDefinition, input: MetricFormInput, context: MetricFormContext): MetricFormResult {
  requireDemographicFields(definition);
  const errors: Record<string, MetricFormError> = {};
  const text = (id: string) => (Object.hasOwn(input, id) ? input[id] : "");

  const shared = validateDemographics(
    { versionId: context.version.id, sex: text("sex"), birthDate: text("birthDate"), examinationDate: text("examinationDate") },
    { versions: [context.version], ageRange: ageRangeOf(definition), today: context.today },
  );
  if (!shared.ok) {
    const { sex, examinationDate, birthDate } = shared.errors;
    if (sex) errors.sex = sex;
    if (examinationDate) errors.examinationDate = examinationDate;
    if (birthDate?.code === "age-out-of-range") errors.age = birthDate;
    else if (birthDate) errors.birthDate = birthDate;
  }

  const ageGroup = shared.ok ? ageGroupFor(shared.value.age, definition.ageGroups) : null;
  const details: Record<string, string> = {};
  for (const field of definition.metric.fields) {
    if (isDemographic(field.id)) continue;
    const inAgeGroup = field.activeWhen === undefined || (ageGroup?.ok === true && field.activeWhen.ageGroup.includes(ageGroup.group.id));
    if (!inAgeGroup || !isShown(field, text)) {
      // A value for a field that is not shown cannot have come from the form.
      if (text(field.id).trim() !== "") errors[field.id] = { code: "not-shown" };
      continue;
    }
    let value: string | MetricFormError | null;
    switch (field.kind) {
      case "text":
        value = readText(field, text(field.id), context.textMaxLength);
        break;
      case "singleChoice":
        value = readChoice(field, text(field.id));
        break;
      case "date":
        value = readDate(field, text(field.id), context.today);
        break;
      case "multiChoice":
        value = readMultiChoice(field, text(field.id));
        break;
      default:
        throw new Error(`The metric field "${field.id}" has the kind ${field.kind}, which the metric form does not support.`);
    }
    if (value === null) continue;
    if (typeof value === "object") errors[field.id] = value;
    else details[field.id] = value;
  }

  if (!shared.ok || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { demographics: shared.value, details } };
}

/** The data of an examination that a store or an export may keep. */
export interface ExportableMetricData {
  readonly sex: Sex;
  readonly age: Age;
  readonly examinationDate: CalendarDate;
  readonly birthDate?: CalendarDate;
  /** The metric values of the fields that are not marked `doNotStore`. */
  readonly details: MetricDetails;
}

/**
 * The one place that decides what of the person's data may be kept beyond the examination (INC-004
 * criterion 9): a metric field marked `doNotStore` in the definition (first name, examiner, date of
 * birth in PDJ) serves the report and the age only and is left out. Sex, age and the examination
 * date are always kept.
 */
export function exportableMetricData(definition: ToolDefinition, demographics: Demographics, details: MetricDetails): ExportableMetricData {
  const stored = (id: string) => definition.metric.fields.find((field) => field.id === id)?.doNotStore !== true;
  return {
    sex: demographics.sex,
    age: demographics.age,
    examinationDate: demographics.examinationDate,
    ...(stored("birthDate") ? { birthDate: demographics.birthDate } : {}),
    details: Object.fromEntries(Object.entries(details).filter(([id]) => stored(id))),
  };
}
