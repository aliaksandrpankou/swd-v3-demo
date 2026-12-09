/* Examination flow state (one examination at a time, like one browser tab of a diagnostician). */
import { ageGroupFor, ageOf, activeField, calculate } from "@/lib/engine"
import { B36, CASES, CODES, D, EXAMS, TABLES, TOOLS, activeVersion, bump, clone, idOfCaseKey, numError, parseNum, todayISO, fmt, type Code, type Def } from "@/lib/model"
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
}
export const X: { exam: ExamState | null } = { exam: null }

export function startExam(k: string, opts: { ver?: number; test?: boolean } = {}) {
  const t = TOOLS[k], v = (opts.ver ? t.versions.find((x) => x.n === opts.ver) : null) || activeVersion(t)!
  X.exam = { tool: k, ver: v.n, def: v.def, steps: STEPS[k] || ["Dane metryczne i kod", "Wyniki", "Wynik"], step: 0, metric: {}, code: "", obs: {}, raw: {}, ans: {}, errs: {}, showErr: false, example: null, test: !!opts.test }
  if (opts.test) X.exam.code = CODES.find((c) => c.tool === k && c.test && !c.used)?.code || ""
  bump()
}
export const visible = (f: any, vals: Record<string, any>) =>
  !f.showWhen || (Array.isArray(vals[f.showWhen.field]) ? vals[f.showWhen.field].includes(f.showWhen.equals) : vals[f.showWhen.field] === f.showWhen.equals)
export const ageDef = (E: ExamState) => (E.tool === "b36" ? B36 : E.def)
export function currentAge(E: ExamState) {
  const a = E.metric.birthDate && E.metric.examinationDate ? ageOf(E.metric.birthDate, E.metric.examinationDate) : null
  return { age: a, group: a ? ageGroupFor(ageDef(E), a.months) : null }
}
export const MSG_AGE = "UWAGA: wiek osoby badanej jest poza zakresem wiekowym narzędzia!"
export const MSG_CODE = "Wprowadzono błędny lub zużyty kod!"
export function checkMetric(E: ExamState) {
  const errs: Record<string, string> = {}
  for (const f of E.def.metric.fields) {
    if (!visible(f, E.metric) || f.required === false) continue
    const v = E.metric[f.id]
    if (v == null || v === "" || (Array.isArray(v) && !v.length)) errs[f.id] = "To pole jest wymagane."
  }
  if (E.metric.examinationDate && E.metric.examinationDate > todayISO()) errs.examinationDate = "Data badania nie może być z przyszłości."
  const { age, group } = currentAge(E)
  if (E.metric.birthDate && E.metric.examinationDate && !age) errs.birthDate = "Data urodzenia musi być wcześniejsza niż data badania."
  if (age && !group) errs.birthDate = MSG_AGE
  const c = CODES.find((x) => x.code === E.code.trim().toUpperCase())
  if (!E.code.trim()) errs.code = "Wpisz kod dostępu."
  else if (!c || c.tool !== E.tool || c.used) errs.code = MSG_CODE
  return { errs, age, c }
}
export function activeTests(E: ExamState) {
  const a = ageOf(E.metric.birthDate, E.metric.examinationDate)!, g = ageGroupFor(B36, a.months)
  const all = E.def.form.steps[1].fields as any[]
  return { act: all.filter((f) => activeField(f, g.id)), off: all.filter((f) => !activeField(f, g.id)), g, age: a }
}
export function scoreErrors(E: ExamState) {
  const errs: Record<string, string> = {}
  for (const f of activeTests(E).act) { const m = numError(f, E.raw[f.id]); if (m) errs[f.id] = m }
  return errs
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
export function acceptCode(E: ExamState, c: Code, age: any) {
  c.used = { date: todayISO(), exam: "E" + (EXAMS.length + 1) }; E.test = E.test || c.test; E.codeRec = c; E.age = age
  toast.success(`Kod ${c.code} przyjęty`, { description: c.test ? "Kod testowy — badanie zostanie oznaczone jako testowe." : undefined })
}
export function computeB36(E: ExamState) {
  const ans: Record<string, number> = {}
  for (const [k, v] of Object.entries(E.raw)) { const p = parseNum(v); if (p.v != null) ans[k] = p.v }
  E.ansNum = ans; E.result = calculate(E.def, TABLES, ans, E.age!.months); saveExam(E)
}
export function saveExam(E: ExamState) {
  EXAMS.unshift({ id: "E" + (EXAMS.length + 1), tool: E.tool, ver: E.ver, code: E.codeRec!.code, test: E.test, date: todayISO(), age: E.age!.text, months: E.age!.months, sex: E.metric.sex, metric: { ...E.metric }, raw: { ...(E.ansNum || {}) }, ans: clone(E.ans), result: E.result ?? null, example: E.example, obs: { ...E.obs }, skipObs: E.skipObs })
  E.codeRec!.used!.exam = EXAMS[0].id
}
/** "Wypełnij przykładem": the client's reference cases (invented persons). */
export function fillExample(id: string) {
  const E = X.exam; if (!E) return
  if (E.tool === "dkcp") {
    const c = D.pdjCase.input
    E.metric = { firstName: "Ola", birthDate: "2016-03-14", sex: c.sex === "Kobieta" ? "female" : "male", residence: "city", fatherEducation: "secondary", motherEducation: "higher", examiner: "A. Nowak", examinationDate: todayISO() }
    E.ans = clone(c.answers); E.ans.B = String(c.answers.B)
  } else {
    const c = CASES.find((x) => x.id === id)!, i = c.input
    let bd: string = i.birthDate, ed: string = i.examDate
    while (ed > todayISO()) { bd = +bd.slice(0, 4) - 2 + bd.slice(4); ed = +ed.slice(0, 4) - 2 + ed.slice(4) }
    E.metric = { birthDate: bd, sex: i.sex === "Kobieta" ? "female" : "male", residence: "city", fatherEducation: "secondary", motherEducation: "higher", priorExam: "no", examiner: "Jan Testowy", examinationDate: ed }
    const obsF = B36.form.steps[0].fields as any[]; E.obs = {}
    for (const [lab, val] of Object.entries(i.observations)) { const f = obsF.find((x) => x.label === lab); if (f && f.options.some((o: any) => o.value === String(val))) E.obs[f.id] = String(val) }
    E.raw = {}; for (const [k, v] of Object.entries(i.raw)) if (v != null) E.raw[idOfCaseKey(k)] = fmt(v as number)
  }
  E.example = id
  if (E.step === 0 && !E.code) { const free = CODES.find((x) => x.tool === E.tool && x.test && !x.used); if (free) E.code = free.code }
  E.errs = {}; E.showErr = false; bump()
  toast.info(`Wypełniono przykładem ${id}`, { description: E.step === 0 ? "Podstawiono wolny kod testowy." : undefined })
}
