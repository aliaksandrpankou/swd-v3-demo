// Reference cases of a tool version for people: the rows of the admin's "Przypadki testowe", the publish
// check and the labels of "Wypełnij przykładem". The comparison itself is the app's (domain/cases/run-cases).
import { normalizeReportText, type CaseDifference, type ReferenceCase } from "@/domain/cases"
import { caseFill, liveToolAge } from "@/lib/b36"
import { dkcpCaseFill } from "@/lib/dkcp"
import { runToolCases, type ToolData } from "@/lib/tool-data"

export interface CaseRow {
  readonly id: string
  /** "wiek 3;1 · M" */
  readonly meta: string
  /** B3/6: the norm group of the case's age, e.g. "3;0–3;2". */
  readonly group: string | null
  /** B3/6: the expected STEN of the areas, in the order of the case. */
  readonly areas: readonly { readonly label: string; readonly sten: number | null }[]
  readonly ok: boolean
  /** One line per difference, in Polish. */
  readonly diffs: readonly string[]
}

export interface CasesRun {
  readonly rows: readonly CaseRow[]
  readonly ok: number
  readonly total: number
  readonly passed: boolean
}

const sexShort = (c: ReferenceCase) => (c.input.sex === "Kobieta" ? "K" : "M")
const show = (v: unknown) => (v === null || v === undefined ? "–" : typeof v === "string" ? `„${v}”` : String(v))

/** Where two texts part, with up to `radius` characters around it on both sides. */
export function textDifference(expected: string, received: string, radius = 40): { at: number; expected: string; received: string } | null {
  const a = normalizeReportText(expected), b = normalizeReportText(received)
  if (a === b) return null
  let at = 0
  while (at < a.length && at < b.length && a[at] === b[at]) at++
  const cut = (s: string) => (at - radius > 0 ? "…" : "") + s.slice(Math.max(0, at - radius), at + radius) + (at + radius < s.length ? "…" : "")
  return { at, expected: cut(a), received: cut(b) }
}

/** A difference as one line: the indicator and both values, or for the report text the place it parts. */
export function describeDifference(d: CaseDifference): string {
  if (d.message) return d.message
  if (d.field === "text" && typeof d.expected === "string") {
    const t = textDifference(d.expected, typeof d.received === "string" ? d.received : "")
    if (t) return `Tekst raportu różni się od znaku ${t.at + 1}: oczekiwano ${show(t.expected)}, otrzymano ${show(t.received)}`
  }
  const dot = d.field.indexOf("."), group = dot < 0 ? "" : d.field.slice(0, dot), name = dot < 0 ? d.field : d.field.slice(dot + 1)
  const label = group === "testSums" ? `suma testów ${name}` : group === "scaleSums" ? `suma skal ${name}` : group === "areas" ? `obszar ${name}` : name
  return `${label}: otrzymano ${show(d.received)}, oczekiwano ${show(d.expected)}`
}

/** Age and sex of a case as the portal fills it on `today` (DKCP cases have no dates: the age is invented). */
export function caseMeta(data: ToolData, c: ReferenceCase, today: string): { meta: string; group: string | null } {
  const [birth, exam] = data.slug === "pdj"
    ? (() => { const m = dkcpCaseFill(data, c, today).metric; return [m.birthDate, m.examinationDate] })()
    : (() => { const f = caseFill(data.definition, c, today); return [f.birthDate, f.examinationDate] })()
  const age = liveToolAge(data.definition, birth, exam)
  const group = data.slug === "b3-6" && age?.group ? `${age.group.from}–${age.group.to}` : null
  return { meta: `wiek ${age?.text ?? "–"} · ${sexShort(c)}`, group }
}

/** Runs every reference case of a version's data. */
export function runCaseRows(data: ToolData, today: string): CasesRun {
  const outcomes = runToolCases(data)
  const rows = data.cases.map((c, i): CaseRow => {
    const o = outcomes[i]
    const areas = Object.entries((c.expected.areas ?? {}) as Record<string, number | null>).map(([label, sten]) => ({ label, sten }))
    return { id: c.id, ...caseMeta(data, c, today), areas, ok: o.status === "match", diffs: o.status === "match" ? [] : o.differences.map(describeDifference) }
  })
  const ok = rows.filter((r) => r.ok).length
  return { rows, ok, total: rows.length, passed: rows.length > 0 && ok === rows.length }
}
