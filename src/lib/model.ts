/* In-memory prototype state: tools, versions, access codes, examinations. Invented data only. */
import { useSyncExternalStore } from "react"
/** @deprecated data.json is a trimmed copy; use src/data/tools/*.json via loadToolData (src/lib/tool-data.ts). Delete once T02/T03 stop using it. */
import raw from "@/data/data.json"
import { ageOf, calculate } from "@/lib/engine"

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Def = any
export const D: any = raw
export const B36: Def = D.b36
export const TABLES: any = D.tables
export const CASES: any[] = D.cases
export const idOfCaseKey = (k: string) => "t" + k.split(".")[0]

/* ---------- formatting & validation ---------- */
export const fmt = (n: number | null | undefined, d?: number) =>
  n == null || Number.isNaN(n) ? "–" : (d == null ? String(n) : Number(n).toFixed(d)).replace(".", ",")
export const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o))
export const todayISO = () => new Date().toISOString().slice(0, 10)
export const plDate = (iso?: string) => (iso ? iso.split("-").reverse().join(".") : "–")
export const nowHM = () => new Date().toLocaleTimeString("pl-PL").slice(0, 5)
export const slugify = (s: string) =>
  s.replace(/ł/g, "l").replace(/Ł/g, "L").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32)
/** Accepts every minus sign people type (- − – — ‐ ‑) and a decimal comma. */
export function parseNum(rawValue: unknown): { empty?: true; bad?: true; v?: number } {
  const s = String(rawValue ?? "").trim().replace(/[−–—‐‑﹣－]/g, "-").replace(",", ".").replace(/\s+/g, "")
  if (s === "") return { empty: true }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { bad: true }
  return { v: Number(s) }
}
/** Validation message for a number field, phrased as "how to fix it". */
export function numError(f: any, rawValue: unknown): string {
  const p = parseNum(rawValue)
  if (p.empty) return f.required === false ? "" : "To pole jest wymagane."
  const range = `Wpisz liczbę od ${fmt(f.min)} do ${fmt(f.max)}.`
  if (p.bad) return `Niepoprawny format. ${range}`
  const step = f.step || 1
  if (p.v! < f.min || p.v! > f.max) return range
  if (Math.abs(p.v! / step - Math.round(p.v! / step)) > 1e-9) return `${range} Dozwolone wartości co ${fmt(step)}${step === 0.5 ? " (np. 23,5)" : step === 0.1 ? " (np. 8,5)" : ""}.`
  return ""
}
export const LEVELS: [number, number, string][] = [[1, 2, "niski"], [3, 4, "poniżej przeciętnej"], [5, 6, "przeciętny"], [7, 8, "powyżej przeciętnej"], [9, 10, "wysoki"]]
export const levelOf = (v: number) => (LEVELS.find(([a, b]) => v >= a && v <= b) || [0, 0, "–"])[2]

/* ---------- metric frames ("Ramka") as in the client's specifications ---------- */
export const FRAMES: Record<string, { title: string; fields: string[]; age?: boolean }[]> = {
  b36: [
    { title: "Osoba badana", fields: ["birthDate", "sex", "residence"] },
    { title: "Rodzina", fields: ["fatherEducation", "motherEducation"] },
    { title: "Wcześniejsze badania", fields: ["priorExam", "priorExamDate", "diagnosis", "diagnosisOther"] },
    { title: "Badanie", fields: ["examiner", "examinationDate"], age: true },
  ],
  dkcp: [
    { title: "Osoba badana", fields: ["firstName", "birthDate", "sex"] },
    { title: "Miejsce zamieszkania", fields: ["residence"] },
    { title: "Rodzina", fields: ["fatherEducation", "motherEducation"] },
    { title: "Badanie", fields: ["examiner", "examinationDate"], age: true },
  ],
}
function dkcpDef(): Def {
  const p = clone(D.pdj)
  return { slug: "dkcp", name: "Diagnoza kompetencji czytania i pisania (DKCP)", ageGroups: p.ageGroups, metric: p.metric,
    form: { steps: p.form.steps.map((s: any) => ({ ...s, title: "Pomiar jakościowy" })) }, steps: [], indicators: [], resultsTable: [] }
}
export const DKCP_EXCLUSIVE: Record<string, string> = { C: "1", G: "1" } // spec: option 1 excludes 2–5 and back

export type VStatus = "Aktywna" | "Szkic" | "Archiwalna"
export type Version = { n: number; status: VStatus; def: Def; date: string }
export type Tool = { key: string; short: string; full: string; prefix: string; digits: number; age: string; time: string; status: string; desc: string; versions: Version[]; log: { at: string; who: string; txt: string }[] }
export const mkVersion = (n: number, status: VStatus, def: Def, date: string): Version => ({ n, status, def: clone(def), date })

export const TOOLS: Record<string, Tool> = {
  b36: { key: "b36", short: "B3/6", full: B36.name, prefix: "B36", digits: 9, age: "3;0–6;11", time: "ok. 90 min", status: "Aktywne",
    desc: "Bateria do diagnozy rozwoju psychomotorycznego dzieci w wieku od 3 do 6 lat. Przygotuj zeszyt odpowiedzi i arkusz wyników: wyniki surowe wpisujesz po zakończeniu badania.",
    versions: [mkVersion(1, "Aktywna", B36, "05.12.2026")], log: [] },
  dkcp: { key: "dkcp", short: "DKCP", full: "Diagnoza kompetencji czytania i pisania u uczniów szkół podstawowych. Pomiar jakościowy", prefix: "PDJ", digits: 9, age: "7;0–15;11", time: "ok. 45 min", status: "Aktywne",
    desc: "Pomiar jakościowy umiejętności czytania i pisania. Wynik ma postać opisu słownego.",
    versions: [mkVersion(1, "Aktywna", dkcpDef(), "04.12.2026")], log: [] },
}
export const ORDER: string[] = ["dkcp", "b36"]
export const activeVersion = (t: Tool) => t.versions.find((v) => v.status === "Aktywna")
export const draftVersion = (t: Tool) => t.versions.find((v) => v.status === "Szkic")

/* ---------- access codes ---------- */
export type Code = { code: string; tool: string; batch: string; test: boolean; used: null | { date: string; exam: string } }
let codeSeq = 712004
export function makeCode(tool: string) { codeSeq += 7919; const t = TOOLS[tool]; return t.prefix + String((codeSeq * 13) % 10 ** t.digits).padStart(t.digits, "0") }
export const CODES: Code[] = []
export const BATCHES = [
  { id: "B-2026-12-05/1", tool: "b36", n: 40, date: "05.12.2026", test: false },
  { id: "T-2026-12-07/1", tool: "b36", n: 10, date: "07.12.2026", test: true },
  { id: "D-2026-12-04/1", tool: "dkcp", n: 30, date: "04.12.2026", test: false },
  { id: "T-2026-12-07/2", tool: "dkcp", n: 5, date: "07.12.2026", test: true },
]
for (const b of BATCHES) for (let i = 0; i < b.n; i++) CODES.push({ code: makeCode(b.tool), tool: b.tool, batch: b.id, test: b.test, used: null })

export type Exam = { id: string; tool: string; ver: number; code: string; test: boolean; date: string; age: string; months: number; sex: string; metric: any; raw: any; ans?: any; result: any; example: string | null; obs?: any; skipObs?: boolean }
export const EXAMS: Exam[] = []
export function caseAnswers(c: any) { const ans: Record<string, number> = {}; for (const [k, v] of Object.entries(c.input.raw)) if (v != null) ans[idOfCaseKey(k)] = v as number; return ans }
;(function seedExams() {
  CASES.forEach((c, i) => {
    const code = CODES.find((x) => x.tool === "b36" && !x.test && !x.used)!
    const a = ageOf(c.input.birthDate, c.input.examDate)!, ans = caseAnswers(c)
    const r = calculate(B36, TABLES, ans, a.months)
    const d = new Date(); d.setDate(d.getDate() - (i * 3 + 1)); const date = d.toISOString().slice(0, 10)
    code.used = { date, exam: "E" + (100 + i) }
    const sex = c.input.sex === "Kobieta" ? "female" : "male"
    EXAMS.push({ id: "E" + (100 + i), tool: "b36", ver: 1, code: code.code, test: false, date, age: a.text, months: a.months, sex, metric: { birthDate: c.input.birthDate, examinationDate: c.input.examDate, sex, examiner: "Jan Testowy" }, raw: ans, result: r, example: c.id })
  })
  const pc = CODES.find((x) => x.tool === "dkcp" && !x.test && !x.used)!; const d = new Date(); d.setDate(d.getDate() - 2)
  pc.used = { date: d.toISOString().slice(0, 10), exam: "E200" }
  EXAMS.push({ id: "E200", tool: "dkcp", ver: 1, code: pc.code, test: false, date: pc.used.date, age: "10;2", months: 122, sex: "female", metric: { firstName: "Ola", birthDate: "2016-03-14", examinationDate: pc.used.date, sex: "female", examiner: "A. Nowak" }, raw: {}, ans: D.pdjCase.input.answers, result: null, example: "pdj-02" })
})()

/* ---------- tiny store: mutate, then bump() so React re-renders ---------- */
let tick = 0
const subs = new Set<() => void>()
export function bump() { tick++; subs.forEach((f) => f()) }
export function useStore() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => tick) }

/* ---------- hash router ---------- */
export function useRoute() { return useSyncExternalStore((f) => { window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f) }, () => location.hash || "#/") }
export const go = (h: string) => { if (location.hash === h) bump(); else location.hash = h }

export function logEv(t: Tool, txt: string) { t.log.unshift({ at: plDate(todayISO()) + " " + nowHM(), who: "admin@pracowniatestow.pl", txt }) }
