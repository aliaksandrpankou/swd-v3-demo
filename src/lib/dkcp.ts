// DKCP (slug `pdj` in the app's data) in the portal: the app's domain code over the published version
// (src/data/tools/pdj.json). The answer checks, the Table B phrase and the whole report text are the app's
// (src/domain); this module only adapts them to the prototype's screens, like src/lib/b36.ts does for B3/6.

import { ageGroupFor } from "@/domain/age"
import { answersToMap, isOptionDisabled, toggleOption, validateAnswers, type AnswerInput, type AnswersResult } from "@/domain/answers"
import type { ReferenceCase } from "@/domain/cases"
import { checkAnswers, type Demographics, type MetricDetails } from "@/domain/examination"
import { buildExaminationReport, type TextReport } from "@/domain/report"
import { calculate } from "@/domain/scoring"
import { answerStepsOf, type AnswerItem, type AnswerStep, type MultiChoiceItem } from "@/domain/tool-definition"
import { AGE_MESSAGE, checkToolMetric, normalizeNumber } from "@/lib/b36"
import { fmt, parseNum } from "@/lib/model"
import type { ToolData } from "@/lib/tool-data"

/** What the answer screen holds: a single choice or B as typed, a multiple choice as a list. */
export type DkcpValues = Readonly<Record<string, string | readonly string[] | undefined>>

/** The one answer screen (A–W) for the age group of the examined person. */
export function dkcpStep(data: ToolData, demographics: Demographics): AnswerStep {
  const group = ageGroupFor(demographics.age, data.definition.ageGroups)
  const steps = answerStepsOf(data.definition, group.ok ? group.group.id : data.definition.ageGroups[0].id)
  return steps[0]
}

/** The input of the screen as the domain reads it: B normalised (any minus sign, a comma), empty values left out. */
export function dkcpInput(step: AnswerStep, values: DkcpValues): AnswerInput {
  const out: Record<string, string | readonly string[]> = {}
  for (const item of step.items) {
    const v = values[item.id]
    if (v === undefined) continue
    if (Array.isArray(v)) { if (v.length) out[item.id] = v; continue }
    const text = String(v).trim()
    if (text === "") continue
    out[item.id] = item.kind === "number" ? normalizeNumber(text) : text
  }
  return out
}

/** DALEJ on the answer screen, as the app checks it. */
export const checkDkcpStep = (step: AnswerStep, values: DkcpValues): AnswersResult => validateAnswers(step.items, dkcpInput(step, values))

/** The message under B, or "" when the value is accepted (spec: "Wartość poza dopuszczalnym zakresem (X-Y)"). */
export function dkcpNumberError(item: AnswerItem, raw: string | undefined, onSubmit = false): string {
  if (item.kind !== "number") return ""
  const text = String(raw ?? "").trim()
  if (text === "") return onSubmit && item.required ? "To pole jest wymagane." : ""
  if (validateAnswers([item], { [item.id]: normalizeNumber(text) }).status !== "out-of-range") return ""
  const p = parseNum(text)
  if (p.bad || !Number.isInteger(p.v)) return `Wpisz liczbę całkowitą od ${fmt(item.min)} do ${fmt(item.max)}.`
  return `Wartość poza dopuszczalnym zakresem (${fmt(item.min)}–${fmt(item.max)}).`
}

/** The multiple-choice rule of the definition (`excludesOthers`): which options are greyed out, and a tick. */
export const optionDisabled = (item: MultiChoiceItem, selected: readonly string[], option: string) => isOptionDisabled(item, selected, option)
export const toggle = (item: MultiChoiceItem, selected: readonly string[], option: string, checked: boolean) => [...toggleOption(item, selected, option, checked)]

/* ---------- result ---------- */

export interface DkcpView {
  readonly ok: true
  /** The Table B phrase (indicator `phraseB`), shown next to B. */
  readonly phraseB: string
  readonly rawB: number
  readonly report: TextReport
}
export type DkcpOutcome = DkcpView | { readonly ok: false; readonly error: string }

/** The confirmed answers checked again as the app's server does, then the report of the domain. */
export function completeDkcp(data: ToolData, demographics: Demographics, details: MetricDetails, values: DkcpValues, accessCode: string): DkcpOutcome {
  try {
    if (!ageGroupFor(demographics.age, data.definition.ageGroups).ok) return { ok: false, error: AGE_MESSAGE }
    const input = dkcpInput(dkcpStep(data, demographics), values)
    const checked = checkAnswers(data.definition, demographics, details, input)
    if (checked.status !== "ok") return { ok: false, error: `Odpowiedzi nie zostały przyjęte (${checked.status}). Sprawdź wprowadzone dane.` }
    const report = buildExaminationReport({ definition: data.definition, tables: data.tables, dictionary: data.dictionary, demographics, metric: details, answers: checked.answers, accessCode })
    const all = { ...details, sex: demographics.sex, ...answersToMap(checked.answers) }
    const calc = calculate(data.definition, data.tables, { age: demographics.age, answers: all })
    if (!calc.ok) throw new Error(calc.error.message)
    return { ok: true, rawB: calc.result.values.rawB, phraseB: calc.result.phrases.phraseB ?? "", report }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { ok: false, error: `Nie udało się przygotować opisu wyników (${detail}). Sprawdź wprowadzone dane lub zgłoś problem Pracowni.` }
  }
}

/* ---------- reference cases ("Wypełnij przykładem") ---------- */

export interface DkcpCaseFill {
  /** The metric with invented persons: the cases give only sex and answers. */
  readonly metric: Record<string, string>
  readonly answers: Record<string, string | string[]>
}

/** A reference case as screen values; the age is 7–14 years on `today`, so it is inside the tool's range. */
export function dkcpCaseFill(data: ToolData, c: ReferenceCase, today: string): DkcpCaseFill {
  const input = c.input as { sex?: string; answers?: Record<string, unknown> }
  const female = input.sex === "Kobieta"
  const index = Math.max(0, data.cases.indexOf(c))
  const birthDate = `${+today.slice(0, 4) - (8 + (index % 7))}-03-14`
  const metric = { firstName: female ? "Ola" : "Kuba", birthDate, sex: female ? "female" : "male", residence: "city", fatherEducation: "secondary", motherEducation: "higher", examiner: "Jan Testowy", examinationDate: today }
  const answers: Record<string, string | string[]> = {}
  for (const [id, v] of Object.entries(input.answers ?? {})) {
    if (v === null || v === undefined) continue
    answers[id] = Array.isArray(v) ? v.map(String) : String(v)
  }
  return { metric, answers }
}

/** The result of a reference case exactly as the portal computes it for the screen. */
export function dkcpCaseResult(data: ToolData, c: ReferenceCase, today: string, override?: (fill: DkcpCaseFill) => DkcpCaseFill): DkcpOutcome {
  const fill = override ? override(dkcpCaseFill(data, c, today)) : dkcpCaseFill(data, c, today)
  const m = checkToolMetric(data, fill.metric, today, 1)
  if (!m.ok) return { ok: false, error: Object.values(m.errors).join(" ") }
  return completeDkcp(data, m.demographics, m.details, fill.answers, `CASE-${c.id}`)
}

/**
 * The result as the system keeps it: the report header without the values of the fields marked
 * "tylko do wydruku" (doNotStore: first name, birth date, examiner); they are shown as empty lines.
 */
export function storedDkcpResult(data: ToolData, outcome: DkcpOutcome): DkcpOutcome {
  if (!outcome.ok) return outcome
  const hidden = new Set(data.definition.metric.fields.filter((f) => f.doNotStore).map((f) => f.id))
  const cells = (data.definition.report.header ?? []).flat()
  const header = outcome.report.header.map((row) => row.map((cell) => {
    const field = cells.find((c) => c.label === cell.label)?.field
    return field && hidden.has(field) ? { label: cell.label, value: "", blank: true } : cell
  }))
  return { ...outcome, report: { ...outcome.report, header } }
}
