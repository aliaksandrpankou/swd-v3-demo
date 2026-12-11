// B3/6 in the portal: the app's domain code over the published version (src/data/tools/b3-6.json).
// Nothing here calculates or words anything itself: the metric check, the answer checks, the calculation
// and the report text are the app's (src/domain). This module only adapts them to the prototype's screens.

import { ageGroupFor, formatAge, formatAgeRange, type Age } from "@/domain/age"
import { validateAnswers, type AnswerInput, type AnswersResult } from "@/domain/answers"
import { ageRangeOf, checkAnswers, liveAge, SYSTEM_TEXTS, validateMetricForm, type Demographics, type MetricDetails, type MetricFormError } from "@/domain/examination"
import { buildExaminationReport, type TextReport } from "@/domain/report"
import { calculate, type CalculationResult } from "@/domain/scoring"
import { answerStepsOf, type AnswerItem, type AnswerStep, type FieldDefinition, type ToolDefinition } from "@/domain/tool-definition"
import type { ReferenceCase } from "@/domain/cases"
import { fmt, parseNum } from "@/lib/model"
import type { ToolData } from "@/lib/tool-data"

/* ---------- metric ---------- */

type MetricValue = string | readonly string[] | undefined

/** Whether a metric field is shown: its `showWhen` holds (a list: among the chosen). */
export function isShown(field: FieldDefinition, values: Readonly<Record<string, MetricValue>>): boolean {
  const c = field.showWhen
  if (!c) return true
  const v = values[c.field]
  return Array.isArray(v) ? v.includes(c.equals) : v === c.equals
}

/** The metric as the domain's form reads it: strings, a multiple choice joined by commas, hidden fields left out. */
export function metricInput(definition: ToolDefinition, values: Readonly<Record<string, MetricValue>>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const f of definition.metric.fields) {
    const v = values[f.id]
    if (v === undefined || !isShown(f, values)) continue
    out[f.id] = Array.isArray(v) ? v.join(",") : String(v)
  }
  return out
}

export const AGE_MESSAGE = "UWAGA: wiek osoby badanej jest poza zakresem wiekowym narzędzia!"

function metricMessage(error: MetricFormError): string {
  switch (error.code) {
    case "required": return "To pole jest wymagane."
    case "invalid-date": return "Wpisz poprawną datę."
    case "birth-after-examination": return "Data urodzenia musi być wcześniejsza niż data badania."
    case "examination-in-future": return "Data nie może być z przyszłości."
    case "age-out-of-range": return AGE_MESSAGE
    case "too-long": return `Wpisz najwyżej ${error.max} znaków.`
    case "invalid-option": return "Tej odpowiedzi nie można połączyć z pozostałymi."
    case "not-shown": return ""
  }
}

export type MetricCheck =
  | { readonly ok: true; readonly demographics: Demographics; readonly details: MetricDetails }
  | { readonly ok: false; readonly errors: Record<string, string> }

/** The metric form check of the app; messages by field id, the age error at `age`. */
export function checkToolMetric(data: ToolData, values: Readonly<Record<string, MetricValue>>, today: string, version: number): MetricCheck {
  const [y, m, d] = today.split("-").map(Number)
  const result = validateMetricForm(data.definition, metricInput(data.definition, values), {
    version: { id: `${data.slug}-v${version}`, name: `v${version}` },
    today: { year: y, month: m, day: d },
    textMaxLength: SYSTEM_TEXTS.form.textMaxLength,
  })
  if (result.ok) return { ok: true, demographics: result.value.demographics, details: result.value.details }
  const errors: Record<string, string> = {}
  for (const [id, e] of Object.entries(result.errors)) if (e) { const msg = metricMessage(e); if (msg) errors[id] = msg }
  return { ok: false, errors }
}

/** The age while the form is filled in, with its norm group, or null until both dates are valid and in order. */
export function liveToolAge(definition: ToolDefinition, birthDate?: string, examinationDate?: string) {
  const age = birthDate && examinationDate ? liveAge(birthDate, examinationDate) : null
  if (!age) return null
  const g = ageGroupFor(age, definition.ageGroups)
  return { age, text: formatAge(age), months: age.years * 12 + age.months, group: g.ok ? g.group : null }
}

export const ageRangeText = (definition: ToolDefinition) => formatAgeRange(ageRangeOf(definition))

/* ---------- answer screens ---------- */

export const b36Steps = (definition: ToolDefinition, ageGroup: string): AnswerStep[] => answerStepsOf(definition, ageGroup)

/** Fields of the raw-score step that the age group does not use (shown as a dash in the result). */
export function inactiveTests(definition: ToolDefinition, ageGroup: string): FieldDefinition[] {
  const step = definition.form.steps.find((s) => s.id === "tests")
  return (step?.fields ?? []).filter((f) => f.activeWhen && !f.activeWhen.ageGroup.includes(ageGroup))
}

/**
 * A typed number as the domain reads it: any minus sign and a decimal comma are accepted, "12,0" is 12.
 * What is not a number is passed as typed, so the domain refuses it.
 */
export function normalizeNumber(raw: string | undefined): string {
  const p = parseNum(raw)
  return p.v != null ? String(p.v) : String(raw ?? "").trim()
}

/** The input of one answer screen: numbers normalised, empty values left out. */
export function stepInput(step: AnswerStep, values: Readonly<Record<string, string | undefined>>): AnswerInput {
  const out: Record<string, string> = {}
  for (const item of step.items) {
    const v = values[item.id]
    if (v === undefined || String(v).trim() === "") continue
    out[item.id] = item.kind === "number" ? normalizeNumber(v) : v
  }
  return out
}

/**
 * DALEJ on one screen, as the app checks it: a skippable step is all or nothing
 * (spec: "brak możliwości przejścia dalej, jeśli którykolwiek z wierszy nie jest uzupełniony").
 */
export function checkStep(step: AnswerStep, values: Readonly<Record<string, string | undefined>>): AnswersResult {
  const input = stepInput(step, values)
  const result = validateAnswers(step.items, input)
  if (!step.skippable || result.status !== "ok") return result
  const missing = step.items.filter((i) => !(i.id in input)).map((i) => i.id)
  return missing.length ? { status: "incomplete", missing } : result
}

const rangeText = (item: Extract<AnswerItem, { kind: "number" }>) => `Wpisz liczbę od ${fmt(item.min)} do ${fmt(item.max)}.`

/** The message under a number field, or "" when the value is accepted. Empty is "required" only on DALEJ. */
export function numberError(item: AnswerItem, raw: string | undefined, onSubmit = false): string {
  if (item.kind !== "number") return ""
  const text = String(raw ?? "").trim()
  if (text === "") return onSubmit && item.required ? "To pole jest wymagane." : ""
  const result = validateAnswers([item], { [item.id]: normalizeNumber(text) })
  if (result.status !== "out-of-range") return ""
  if (parseNum(text).bad) return `Niepoprawny format. ${rangeText(item)}`
  const step = item.step ?? 1
  if (!Number.isInteger(step)) return `${rangeText(item)} Dozwolone wartości co ${fmt(step)} (np. 8,5).`
  return Number.isInteger(parseNum(text).v) ? rangeText(item) : `${rangeText(item)} Tylko liczby całkowite.`
}

/* ---------- calculation and report ---------- */

export type Interval = { 90?: [number, number]; 95?: [number, number] }

/** The result as the result screen reads it: STEN by indicator, intervals by `pu_<indicator>`, inactive as a set. */
export interface B36View {
  readonly ok: true
  readonly group: { readonly id: string; readonly from: string; readonly to: string }
  readonly values: Readonly<Record<string, number>>
  readonly levels: Readonly<Record<string, string>>
  readonly intervals: Readonly<Record<string, Interval>>
  readonly inactive: ReadonlySet<string>
  /** Results table rows of the definition (labels, Ws indicator). */
  readonly rows: ToolDefinition["report"]["resultsTable"]["rows"]
  /** The raw-score fields with their labels, in the form's order. */
  readonly tests: readonly { readonly id: string; readonly label: string }[]
  /** The STEN level bands of the definition (1–2 niski … 9–10 wysoki), for the charts' level labels. */
  readonly bands: readonly { readonly from: number; readonly to: number; readonly label: string }[]
  readonly report: TextReport
  /** The raw-score tests grouped by scale, as the definition's calculation builds the scales (for the tests grid). */
  readonly testGroups: readonly TestGroup[]
}
export type B36Outcome = B36View | { readonly ok: false; readonly error: string }

/** Tests of one scale that are summed together (`sum`: the indicator holding their sum); a lone test has no `sum`. */
export interface TestGroup { readonly scale: string; readonly sum?: string; readonly tests: readonly string[] }

/**
 * The tests behind each scale (the report table's non-area rows), read from the calculation steps:
 * a norm lookup on a sum is one summed group, a composite is its inputs' groups in order.
 * A group contained in a larger one of the same scale (Czytanie: litery alone, then litery + słowa) is dropped.
 */
export function testGroupsOf(definition: ToolDefinition): TestGroup[] {
  const steps = new Map(definition.calculation.steps.map((s) => [s.output, s]))
  const walk = (out: string, scale: string): TestGroup[] => {
    const leaf = /^sten_(t\w+)$/.exec(out)
    if (leaf) return [{ scale, tests: [leaf[1]] }]
    const step = steps.get(out)
    if (!step) return []
    if (step.kind === "composite") return step.inputs.flatMap((i) => walk(i.indicator, scale))
    if (step.kind === "normLookup") {
      const sum = steps.get(step.input)
      if (sum?.kind === "composite") return [{ scale, sum: step.input, tests: sum.inputs.flatMap((i) => walk(i.indicator, scale).flatMap((g) => g.tests)) }]
    }
    return []
  }
  return definition.report.resultsTable.rows.filter((r) => !r.indicator.startsWith("area_")).flatMap((row) => {
    const all = walk(row.indicator, row.indicator)
    return all.filter((g) => !all.some((o) => o !== g && o.tests.length > g.tests.length && g.tests.every((t) => o.tests.includes(t))))
  })
}

function toView(definition: ToolDefinition, result: CalculationResult, report: TextReport): B36View {
  const group = definition.ageGroups.find((g) => g.id === result.ageGroup)!
  const intervals: Record<string, Interval> = {}
  for (const [k, list] of Object.entries(result.intervals)) {
    const iv: Interval = {}
    for (const i of list) iv[i.level] = [i.from, i.to]
    intervals[k] = iv
  }
  const tests = definition.form.steps.find((s) => s.id === "tests")?.fields ?? []
  const level = definition.calculation.steps.find((s) => s.kind === "stenLevel")
  const bands = (level && level.kind === "stenLevel" ? level.bands : undefined) ?? []
  return {
    ok: true, group: { id: group.id, from: group.from, to: group.to },
    values: result.values, levels: result.levels, intervals, inactive: new Set(result.inactive),
    rows: definition.report.resultsTable.rows, tests: tests.map((f) => ({ id: f.id, label: f.label })), bands, report, testGroups: testGroupsOf(definition),
  }
}

/** A failure of the calculation in words a diagnostician can pass on; never a white screen. */
function failure(error: unknown): B36Outcome {
  const detail = error instanceof Error ? error.message : String(error)
  return { ok: false, error: `Nie udało się obliczyć wyniku (${detail}). Sprawdź wprowadzone dane lub zgłoś problem Pracowni.` }
}

/**
 * The confirmed answers (both screens) checked again as the app's server does, calculated and described.
 * `values`: behaviour options and raw scores as typed, by field id.
 */
export function completeB36(data: ToolData, demographics: Demographics, details: MetricDetails, values: Readonly<Record<string, string | undefined>>, accessCode: string): B36Outcome {
  try {
    const group = ageGroupFor(demographics.age, data.definition.ageGroups)
    if (!group.ok) return { ok: false, error: AGE_MESSAGE }
    const input: Record<string, string | readonly string[]> = {}
    for (const step of b36Steps(data.definition, group.group.id)) Object.assign(input, stepInput(step, values))
    const checked = checkAnswers(data.definition, demographics, details, input)
    if (checked.status !== "ok") return { ok: false, error: `Odpowiedzi nie zostały przyjęte (${checked.status}). Sprawdź wprowadzone dane.` }
    const answers = Object.fromEntries(Object.entries(checked.answers).map(([id, a]) => [id, a.kind === "number" ? a.value : a.kind === "single" ? a.option : a.options]))
    const outcome = calculate(data.definition, data.tables, { age: demographics.age, answers: { ...details, sex: demographics.sex, ...answers } })
    if (!outcome.ok) return failure(new Error(outcome.error.message))
    const report = buildExaminationReport({ definition: data.definition, tables: data.tables, dictionary: data.dictionary, demographics, metric: details, answers: checked.answers, accessCode })
    return toView(data.definition, outcome.result, report)
  } catch (error) {
    return failure(error)
  }
}

/* ---------- reference cases ("Wypełnij przykładem") ---------- */

export interface CaseFill {
  readonly sex: "female" | "male"
  readonly birthDate: string
  readonly examinationDate: string
  /** Field id → value as the screen holds it. */
  readonly values: Record<string, string>
  /** Case values the definition does not offer (left empty, the diagnostician picks them). */
  readonly notOffered: readonly string[]
}

/** Moves both dates back by whole years until the examination is not in the future; the age stays the same. */
export function shiftToPast(birthDate: string, examinationDate: string, today: string): [string, string] {
  let [b, e] = [birthDate, examinationDate]
  const back = (iso: string) => String(+iso.slice(0, 4) - 1).padStart(4, "0") + iso.slice(4)
  while (e > today) { b = back(b); e = back(e) }
  // 29.02 in a common year does not exist: the day before keeps the age in whole months.
  const fix = (iso: string) => (iso.endsWith("-02-29") && !isLeap(+iso.slice(0, 4)) ? iso.slice(0, 8) + "28" : iso)
  return [fix(b), fix(e)]
}
const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

/** A reference case as screen values, through the `caseKey` of the definition's fields. */
export function caseFill(definition: ToolDefinition, c: ReferenceCase, today: string): CaseFill {
  const input = c.input as { sex?: string; birthDate?: string; examDate?: string; observations?: Record<string, unknown>; raw?: Record<string, unknown> }
  const fields = definition.form.steps.flatMap((s) => s.fields)
  const byKey = new Map(fields.map((f) => [f.caseKey ?? f.id, f]))
  const values: Record<string, string> = {}
  const notOffered: string[] = []
  for (const group of [input.observations ?? {}, input.raw ?? {}]) {
    for (const [key, value] of Object.entries(group)) {
      const f = byKey.get(key)
      if (!f || value === null || value === undefined) continue
      if (f.kind === "singleChoice") {
        if (f.options.some((o) => o.value === String(value))) values[f.id] = String(value)
        else notOffered.push(`${f.label}: ${String(value)}`)
      } else values[f.id] = fmt(value as number)
    }
  }
  const [birthDate, examinationDate] = shiftToPast(input.birthDate ?? "", input.examDate ?? "", today)
  return { sex: input.sex === "Kobieta" ? "female" : "male", birthDate, examinationDate, values, notOffered }
}

export type { Age }

/** The result of a reference case on its raw scores (the behaviour step skipped), as the portal would show it. */
export function caseResult(data: ToolData, c: ReferenceCase, today: string): B36Outcome {
  const fill = caseFill(data.definition, c, today)
  const metric = { birthDate: fill.birthDate, examinationDate: fill.examinationDate, sex: fill.sex, residence: "city", fatherEducation: "secondary", motherEducation: "higher", priorExam: "no", examiner: "Jan Testowy" }
  const m = checkToolMetric(data, metric, today, 1)
  if (!m.ok) return { ok: false, error: Object.values(m.errors).join(" ") }
  const obsIds = new Set(data.definition.form.steps[0].fields.map((f) => f.id))
  const tests = Object.fromEntries(Object.entries(fill.values).filter(([k]) => !obsIds.has(k)))
  return completeB36(data, m.demographics, m.details, tests, `CASE-${c.id}`)
}
