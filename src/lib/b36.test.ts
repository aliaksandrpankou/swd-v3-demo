import { beforeAll, describe, expect, it } from "vitest"
import { loadToolData, type ToolData } from "@/lib/tool-data"
import { b36Steps, caseFill, checkToolMetric, checkStep, completeB36, inactiveTests, numberError, shiftToPast, type B36View } from "@/lib/b36"
import { parseNum } from "@/lib/model"

// What the B3/6 screens are fed with: the portal path (metric → behaviour → raw scores → result), on every
// reference case, must give the STEN the client's calculator gives.
let data: ToolData
beforeAll(async () => { data = await loadToolData("b3-6") })
const TODAY = "2026-12-09"
const metricOf = (birthDate: string, examinationDate: string, sex = "male") =>
  ({ birthDate, examinationDate, sex, residence: "city", fatherEducation: "secondary", motherEducation: "higher", priorExam: "no", examiner: "Jan Testowy" })

function runCase(id: string, observations: "case" | "skip" | Record<string, string> = "case"): B36View {
  const c = data.cases.find((x) => x.id === id)!
  const fill = caseFill(data.definition, c, TODAY)
  const m = checkToolMetric(data, metricOf(fill.birthDate, fill.examinationDate, fill.sex), TODAY, 1)
  if (!m.ok) throw new Error(JSON.stringify(m.errors))
  const obsIds = new Set(data.definition.form.steps[0].fields.map((f) => f.id))
  const tests = Object.fromEntries(Object.entries(fill.values).filter(([k]) => !obsIds.has(k)))
  const obs = observations === "skip" ? {} : observations === "case" ? Object.fromEntries(Object.entries(fill.values).filter(([k]) => obsIds.has(k))) : observations
  const r = completeB36(data, m.demographics, m.details, { ...obs, ...tests }, "B36TEST0001")
  if (!r.ok) throw new Error(r.error)
  return r
}

describe("B3/6 portal path on the reference cases", () => {
  it("has the ten cases", () => expect(data.cases.map((c) => c.id)).toHaveLength(10))

  it.each(Array.from({ length: 10 }, (_, i) => `b36-${String(i + 1).padStart(2, "0")}`))("%s: STEN of tests, scales and areas match", (id) => {
    const c = data.cases.find((x) => x.id === id)!
    const fill = caseFill(data.definition, c, TODAY)
    const r = runCase(id, fill.notOffered.length ? "skip" : "case")
    const byLabel = new Map(data.definition.calculation.indicators.map((i) => [i.caseKey ?? i.key, i.key]))
    const diffs: string[] = []
    for (const group of ["tests", "scales", "areas", "testSums", "scaleSums"]) {
      for (const [label, expected] of Object.entries((c.expected[group] ?? {}) as Record<string, number | null>)) {
        const key = byLabel.get(label)!
        const got = r.inactive.has(key) ? null : r.values[key]
        if (got !== expected) diffs.push(`${group}.${label}: ${got} ≠ ${expected}`)
        // Every active scale and area has both confidence intervals around its STEN.
        if (group === "scales" || group === "areas") {
          const iv = r.intervals["pu_" + key]
          if (expected !== null && !(iv?.[90] && iv?.[95] && iv[90][0] <= got! && got! <= iv[90][1] && iv[95][0] <= iv[90][0])) diffs.push(`pu_${key}: ${JSON.stringify(iv)}`)
        }
      }
    }
    expect(diffs).toEqual([])
    expect(r.report.paragraphs.length).toBeGreaterThan(3)
  })
})

describe("B3/6 report text", () => {
  it("b36-07 with the behaviour step: the introduction describes the behaviour, then the recommendations", () => {
    const fill = caseFill(data.definition, data.cases.find((x) => x.id === "b36-07")!, TODAY)
    expect(fill.notOffered).toEqual(["Przerwy w badaniu: 2"])
    const obs = Object.fromEntries(Object.entries(fill.values).filter(([k]) => k.startsWith("obs_")))
    const r = runCase("b36-07", { ...obs, obs_przerwy: "1" })
    const intro = r.report.paragraphs[0].replace(/\u00a0/g, " ")
    expect(intro).toMatch(/^Badanie przeprowadzono za pomocą Baterii/)
    expect(intro).toContain("Chłopiec miał duże trudności z nawiązaniem prawidłowego kontaktu")
    expect(intro).toContain("Konieczne było rozłożenie badania na dwa spotkania.")
    const after = r.report.paragraphs.slice(r.report.paragraphsBeforeTable)
    expect(after[0]).toBe("Zalecenia:")
    expect(after.length).toBeGreaterThan(1)
  })

  it("skipping the behaviour step leaves only the fixed first sentence of the introduction", () => {
    const r = runCase("b36-07", "skip")
    expect(r.report.paragraphs[0].replace(/\u00a0/g, " ")).toBe("Badanie przeprowadzono za pomocą Baterii diagnozy rozwoju psychomotorycznego dzieci w wieku 3–6 lat (B3/6).")
  })

  it("girls get the female dictionary texts", () => {
    const girl = data.cases.find((c) => c.input.sex === "Kobieta")!
    const r = runCase(girl.id, "skip")
    expect(r.report.paragraphs.join(" ")).not.toMatch(/Chłopiec|chłopca/)
  })
})

describe("B3/6 metric: age limits of the specification", () => {
  const check = (birth: string, exam: string) => checkToolMetric(data, metricOf(birth, exam), TODAY, 1)
  const groupOf = (birth: string, exam: string) => { const m = check(birth, exam); if (!m.ok) return null; const a = m.demographics.age; return data.definition.ageGroups.find((g) => { const [fy, fm] = g.from.split(";").map(Number); const [ty, tm] = g.to.split(";").map(Number); const n = a.years * 12 + a.months; return n >= fy * 12 + fm && n <= ty * 12 + tm })!.id }
  it.each([
    ["3;0", "2022-05-10", "2025-05-10", "g36-38"],
    ["4;11", "2020-06-10", "2025-05-10", "g54-59"],
    ["5;0", "2020-05-10", "2025-05-10", "g60-65"],
    ["6;11", "2018-06-10", "2025-05-10", "g78-83"],
  ])("%s is accepted (%s → %s)", (_age, birth, exam, group) => expect(groupOf(birth, exam)).toBe(group))

  it.each([["2;11", "2022-06-10", "2025-05-10"], ["7;0", "2018-05-10", "2025-05-10"]])("%s is refused with the age message", (_age, birth, exam) => {
    const m = check(birth, exam)
    expect(m.ok).toBe(false)
    if (!m.ok) expect(m.errors.age).toBe("UWAGA: wiek osoby badanej jest poza zakresem wiekowym narzędzia!")
  })

  it("3–4 years: 7a and 24 shown, the 5–6 tests hidden; 5–6 years the other way round", () => {
    const ids = (g: string) => b36Steps(data.definition, g).find((s) => s.id === "tests")!.items.map((i) => i.id)
    expect(ids("g54-59")).toEqual(expect.arrayContaining(["t7a", "t24"]))
    expect(ids("g54-59")).not.toEqual(expect.arrayContaining(["t7b"]))
    expect(inactiveTests(data.definition, "g54-59").map((f) => f.id)).toEqual(["t7b", "t8", "t10", "t12", "t13", "t14", "t16"])
    expect(inactiveTests(data.definition, "g60-65").map((f) => f.id)).toEqual(["t7a", "t24"])
  })

  it("a prior examination asks for its date and diagnosis; 'inne' asks what", () => {
    const m = checkToolMetric(data, { ...metricOf("2021-01-01", "2025-05-10"), priorExam: "yes", diagnosis: ["other"] }, TODAY, 1)
    expect(m.ok).toBe(false)
    if (!m.ok) expect(Object.keys(m.errors).sort()).toEqual(["diagnosisOther", "priorExamDate"])
  })
})

describe("B3/6 answer screens", () => {
  const steps = () => b36Steps(data.definition, "g60-65")
  it("behaviour: all or nothing", () => {
    const obs = steps().find((s) => s.id === "observations")!
    expect(checkStep(obs, {}).status).toBe("empty")
    const partial = checkStep(obs, { obs_kontakt: "1" })
    expect(partial.status).toBe("incomplete")
    if (partial.status === "incomplete") expect(partial.missing).toHaveLength(11)
  })
  it("raw scores: any minus, comma or point; range and step from the definition", () => {
    const tests = steps().find((s) => s.id === "tests")!
    const t1 = tests.items.find((i) => i.id === "t1")!, t22 = tests.items.find((i) => i.id === "t22")!
    expect(numberError(t1, "12")).toBe("")
    expect(numberError(t1, "12,0")).toBe("")
    expect(numberError(t1, "−3")).toBe("Wpisz liczbę od 0 do 20.")
    expect(numberError(t1, "21")).toBe("Wpisz liczbę od 0 do 20.")
    expect(numberError(t1, "2,5")).toBe("Wpisz liczbę od 0 do 20. Tylko liczby całkowite.")
    expect(numberError(t1, "abc")).toBe("Niepoprawny format. Wpisz liczbę od 0 do 20.")
    expect(numberError(t1, "", true)).toBe("To pole jest wymagane.")
    expect(numberError(t22, "8,5")).toBe("")
    expect(numberError(t22, "8.5")).toBe("")
    expect(numberError(t22, "8,55")).toBe("Wpisz liczbę od 0,1 do 14. Dozwolone wartości co 0,1 (np. 8,5).")
    expect(numberError(t22, "0")).toBe("Wpisz liczbę od 0,1 do 14. Dozwolone wartości co 0,1 (np. 8,5).")
  })
})

describe("example dates", () => {
  it("move back by whole years when the examination would be in the future", () => {
    expect(shiftToPast("2022-03-15", "2027-01-20", "2026-12-09")).toEqual(["2021-03-15", "2026-01-20"])
    expect(shiftToPast("2020-08-01", "2025-10-15", "2026-12-09")).toEqual(["2020-08-01", "2025-10-15"])
  })
})

describe("B3/6 tests grid on the client's printed report (M, 01.02.2020, examined 15.03.2023)", () => {
  const raw: Record<string, string> = { t1: "5", t18: "8", t23: "10", t9: "5", t11: "0", t2: "11", t3: "2", t6: "28", t17: "11", t22: "4,7", t7a: "230", t4: "12", t5: "18", t24: "0", t15: "7", t19: "16", t20: "8", t21: "12" }
  const run = () => {
    const m = checkToolMetric(data, metricOf("2020-02-01", "2023-03-15"), TODAY, 1)
    if (!m.ok) throw new Error(JSON.stringify(m.errors))
    const r = completeB36(data, m.demographics, m.details, raw, "B36TEST0002")
    if (!r.ok) throw new Error(r.error)
    return r
  }
  it("groups the tests as the report prints them, from the definition", () => {
    expect(run().testGroups.map((g) => g.tests.join("+"))).toEqual(["t1+t18+t23", "t9+t10+t11+t12+t14", "t2+t3+t6", "t17", "t22", "t7a", "t7b+t8", "t4+t5", "t24", "t13", "t15+t16", "t19", "t20", "t21"])
  })
  it("w.p. and sums equal the printed ones; inactive tests and sums are dashes", () => {
    const r = run(), v = (k: string) => (r.inactive.has(k) ? null : r.values[k])
    expect(["t1", "t18", "t23", "t9", "t11", "t2", "t3", "t6", "t17", "t22", "t7a", "t4", "t5", "t24", "t15", "t19", "t20", "t21"].map((t) => v("sten_" + t))).toEqual([2, 10, 10, 7, 3, 10, 7, 10, 10, 5, 2, 6, 9, 1, 10, 10, 8, 9])
    expect(["sum_a", "sum_b", "sum_c", "sum_g", "sum_P", "sum_ES", "sum_KE", "area_poz", "area_mot", "area_es", "area_ke"].map(v)).toEqual([22, 10, 27, 15, 38, 9, 37, 9, 2, 4, 10])
    expect(v("ws_t22")).toBe(4.7)
    expect([v("sum_f"), v("sten_t7b"), v("pisanie")]).toEqual([null, null, null])
  })
})

describe("every minus sign counts as a minus", () => {
  const signs = ["-", "\u2010", "\u2011", "\u2012", "\u2013", "\u2014", "\u2015", "\u2212", "\u2043", "\u207b", "\u208b", "\u2796", "\u02d7", "\ufe63", "\uff0d"]
  it.each(signs)("U+%#x before a number is a minus, not text", (sign) => {
    expect(parseNum(`${sign}5`)).toEqual({ v: -5 })
    expect(parseNum(`${sign} 2,5`)).toEqual({ v: -2.5 })
    expect(parseNum(`${sign}`)).toEqual({ bad: true })
  })
})
