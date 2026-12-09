/* Examination flow state (one examination at a time, like one browser tab of a diagnostician). */
import { formatAge, ageGroupFor } from "@/domain/age"
import { liveAge, type Demographics, type MetricDetails } from "@/domain/examination"
import { CODES, D, EXAMS, TOOLS, activeVersion, bump, clone, numError, todayISO, type Code, type Def } from "@/lib/model"
import { caseFill, checkB36Metric, completeB36, liveB36Age, type B36Outcome } from "@/lib/b36"
import type { ToolData } from "@/lib/tool-data"
import { toast } from "sonner"

/* eslint-disable @typescript-eslint/no-explicit-any */
export const STEPS: Record<string, string[]> = {
  b36: ["Dane metryczne i kod", "Zachowanie podczas badania", "Wyniki surowe", "Wynik"],
  dkcp: ["Dane metryczne i kod", "Pomiar jakościowy", "Wynik"],
}
export type ExamState = {
  tool: string; ver: number; def: Def; steps: string[]; step: number
  metric: Record<string, any>; code: string; obs: Record<string, string>; raw: Record<string, string>; ans: Record<string, any>
  errs: Record<string, string>; showErr: boolean; example: string | null; test: boolean; skipObs?: boolean
  age?: { months: number; text: string }; codeRec?: Code; result?: any; ansNum?: Record<string, number>
  /** B3/6: the published version the examination runs on, and the metric the domain accepted. */
  data?: ToolData; accepted?: { demographics: Demographics; details: MetricDetails }
}
export const X: { exam: ExamState | null } = { exam: null }

export function startExam(k: string, opts: { ver?: number; test?: boolean; data?: ToolData; quiet?: boolean } = {}) {
  const t = TOOLS[k], v = (opts.ver ? t.versions.find((x) => x.n === opts.ver) : null) || activeVersion(t)!
  const def = k === "b36" && opts.data ? opts.data.definition : v.def
  X.exam = { tool: k, ver: v.n, def, data: opts.data, steps: STEPS[k] || ["Dane metryczne i kod", "Wyniki", "Wynik"], step: 0, metric: {}, code: "", obs: {}, raw: {}, ans: {}, errs: {}, showErr: false, example: null, test: !!opts.test }
  if (opts.test) X.exam.code = CODES.find((c) => c.tool === k && c.test && !c.used)?.code || ""
  if (!opts.quiet) bump()
}
export const visible = (f: any, vals: Record<string, any>) =>
  !f.showWhen || (Array.isArray(vals[f.showWhen.field]) ? vals[f.showWhen.field].includes(f.showWhen.equals) : vals[f.showWhen.field] === f.showWhen.equals)

/** Age while the form is filled in (the app's rule, domain/age) and its norm group. */
export function currentAge(E: ExamState) {
  if (E.data) { const a = liveB36Age(E.def, E.metric.birthDate, E.metric.examinationDate); return { age: a, group: a?.group ?? null } }
  const raw = E.metric.birthDate && E.metric.examinationDate ? liveAge(E.metric.birthDate, E.metric.examinationDate) : null
  const age = raw && { months: raw.years * 12 + raw.months, text: formatAge(raw) }
  const g = raw ? ageGroupFor(raw, E.def.ageGroups as { id: string; from: string; to: string }[]) : null
  return { age, group: g?.ok ? g.group : null }
}
export const MSG_CODE = "Wprowadzono błędny lub zużyty kod!"
function checkCode(E: ExamState) {
  const c = CODES.find((x) => x.code === E.code.trim().toUpperCase())
  if (!E.code.trim()) return { c, err: "Wpisz kod dostępu." }
  if (!c || c.tool !== E.tool || c.used) return { c, err: MSG_CODE }
  return { c, err: "" }
}
export function checkMetric(E: ExamState) {
  let errs: Record<string, string> = {}
  if (E.data) {
    const r = checkB36Metric(E.data, E.metric, todayISO(), E.ver)
    if (r.ok) E.accepted = { demographics: r.demographics, details: r.details }
    else errs = r.errors
  } else {
    // DKCP: until T03 the old metric of data.json, with the app's age rule.
    for (const f of E.def.metric.fields) {
      if (!visible(f, E.metric) || f.required === false) continue
      const v = E.metric[f.id]
      if (v == null || v === "" || (Array.isArray(v) && !v.length)) errs[f.id] = "To pole jest wymagane."
    }
    if (E.metric.examinationDate && E.metric.examinationDate > todayISO()) errs.examinationDate = "Data nie może być z przyszłości."
    const { age, group } = currentAge(E)
    if (E.metric.birthDate && E.metric.examinationDate && !age) errs.birthDate = "Data urodzenia musi być wcześniejsza niż data badania."
    if (age && !group) errs.age = "UWAGA: wiek osoby badanej jest poza zakresem wiekowym narzędzia!"
  }
  const { c, err } = checkCode(E)
  if (err) errs.code = err
  return { errs, age: currentAge(E).age, c }
}
export function dkcpErrors(E: ExamState) {
  const errs: Record<string, string> = {}
  for (const f of E.def.form.steps[0].fields) {
    if (f.required === false) continue
    const v = E.ans[f.id]
    if (f.kind === "number") { const m = numError(f, v); if (m) errs[f.id] = m } else if (!v || (Array.isArray(v) && !v.length)) errs[f.id] = "Zaznacz odpowiedź."
  }
  return errs
}
export function advance() { const E = X.exam!; E.step++; E.showErr = false; E.errs = {}; bump(); document.getElementById("scroll-top")?.scrollIntoView() }
export function acceptCode(E: ExamState, c: Code, age: { months: number; text: string }) {
  c.used = { date: todayISO(), exam: "E" + (EXAMS.length + 1) }; E.test = E.test || c.test; E.codeRec = c; E.age = age
  toast.success(`Kod ${c.code} przyjęty`, { description: c.test ? "Kod testowy — badanie zostanie oznaczone jako testowe." : undefined })
}
/** B3/6 after the last answer screen: the domain checks, calculates and describes; the result is kept with the examination. */
export function computeB36(E: ExamState) {
  const { demographics, details } = E.accepted!
  const result: B36Outcome = completeB36(E.data!, demographics, details, { ...E.obs, ...E.raw }, E.codeRec!.code)
  E.result = result
  E.ansNum = result.ok ? Object.fromEntries(result.tests.filter((t) => !result.inactive.has("ws_" + t.id)).map((t) => [t.id, result.values["ws_" + t.id]])) : {}
  saveExam(E)
}
/** What the system keeps: the metric without the fields marked "tylko do wydruku" (doNotStore). */
function storedMetric(E: ExamState) {
  const kept = (id: string) => !E.def.metric.fields.find((f: any) => f.id === id)?.doNotStore
  return Object.fromEntries(Object.entries(E.metric).filter(([id]) => kept(id)))
}
export function saveExam(E: ExamState) {
  EXAMS.unshift({ id: "E" + (EXAMS.length + 1), tool: E.tool, ver: E.ver, code: E.codeRec!.code, test: E.test, date: todayISO(), age: E.age!.text, months: E.age!.months, sex: E.metric.sex, metric: E.data ? storedMetric(E) : { ...E.metric }, raw: { ...(E.ansNum || {}) }, ans: clone(E.ans), result: E.result ?? null, example: E.example, obs: { ...E.obs }, skipObs: E.skipObs })
  E.codeRec!.used!.exam = EXAMS[0].id
}
/** "Wypełnij przykładem": the client's reference cases (invented persons). */
export function fillExample(id: string) {
  const E = X.exam; if (!E) return
  let note: string | undefined
  if (E.tool === "dkcp") {
    const c = D.pdjCase.input
    E.metric = { firstName: "Ola", birthDate: "2016-03-14", sex: c.sex === "Kobieta" ? "female" : "male", residence: "city", fatherEducation: "secondary", motherEducation: "higher", examiner: "A. Nowak", examinationDate: todayISO() }
    E.ans = clone(c.answers); E.ans.B = String(c.answers.B)
  } else {
    const c = E.data?.cases.find((x) => x.id === id); if (!c) return
    const f = caseFill(E.def, c, todayISO())
    if (E.step === 0) E.metric = { birthDate: f.birthDate, sex: f.sex, residence: "city", fatherEducation: "secondary", motherEducation: "higher", priorExam: "no", examiner: "Jan Testowy", examinationDate: f.examinationDate }
    const obsIds = new Set(E.def.form.steps[0].fields.map((x: any) => x.id))
    if (E.step <= 1) E.obs = Object.fromEntries(Object.entries(f.values).filter(([k]) => obsIds.has(k)))
    E.raw = Object.fromEntries(Object.entries(f.values).filter(([k]) => !obsIds.has(k)))
    if (f.notOffered.length && E.step <= 1) note = `Brak w opisie testu: ${f.notOffered.join(", ")} — wybierz ręcznie.`
  }
  E.example = id
  if (E.step === 0 && !E.code) { const free = CODES.find((x) => x.tool === E.tool && x.test && !x.used); if (free) E.code = free.code }
  E.errs = {}; E.showErr = false; bump()
  toast.info(`Wypełniono przykładem ${id}`, { description: [E.step === 0 ? "Podstawiono wolny kod testowy." : "", note ?? ""].filter(Boolean).join(" ") || undefined })
}
