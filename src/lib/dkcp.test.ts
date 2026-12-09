import { beforeAll, describe, expect, it } from "vitest"
import { normalizeReportText } from "@/domain/cases"
import { NBSP } from "@/domain/report"
import { checkDkcpStep, dkcpCaseFill, dkcpCaseResult, dkcpNumberError, dkcpStep, optionDisabled, toggle, type DkcpOutcome, type DkcpView } from "@/lib/dkcp"
import { checkToolMetric } from "@/lib/b36"
import { DICTIONARY_CORRECTIONS, loadToolData, type ToolData } from "@/lib/tool-data"
import type { MultiChoiceItem } from "@/domain/tool-definition"

const TODAY = "2026-12-09"
let data: ToolData
beforeAll(async () => { data = await loadToolData("pdj") })

const ok = (o: DkcpOutcome): DkcpView => { if (!o.ok) throw new Error(o.error); return o }
const textOf = (o: DkcpOutcome) => ok(o).report.paragraphs.join("\n\n")
const caseOf = (id: string) => data.cases.find((c) => c.id === id)!

describe("DKCP screen text = expected text of every reference case", () => {
  it.each(["pdj-01", "pdj-02", "pdj-03", "pdj-04", "pdj-05", "pdj-06", "pdj-07", "pdj-08"])("%s", (id) => {
    const c = caseOf(id)
    expect(normalizeReportText(textOf(dkcpCaseResult(data, c, TODAY)))).toBe(normalizeReportText(String(c.expected.text)))
  })
})

describe("DKCP report", () => {
  it("has the header of the definition with the metric values", () => {
    const r = ok(dkcpCaseResult(data, caseOf("pdj-02"), TODAY))
    const cells = r.report.header.flat().map((f) => `${f.label} ${f.value}`)
    expect(cells).toContain("Imię: Ola")
    expect(cells).toContain("Diagnosta Jan Testowy")
    expect(cells.some((c) => c.startsWith("Data badania: 09.12.2026"))).toBe(true)
  })

  it("is worded for a girl or a boy on the same answers", () => {
    const c = caseOf("pdj-02")
    const girl = textOf(dkcpCaseResult(data, c, TODAY))
    const boy = textOf(dkcpCaseResult(data, c, TODAY, (f) => ({ ...f, metric: { ...f.metric, sex: "male" } })))
    expect(girl).toContain("uczennica wykonała")
    expect(boy).toContain("uczeń wykonał")
    expect(girl).not.toBe(boy)
  })

  it("gives different class phrases for B = 0, 56, 150", () => {
    const at = (b: string) => ok(dkcpCaseResult(data, caseOf("pdj-01"), TODAY, (f) => ({ ...f, answers: { ...f.answers, B: b } })))
    const phrases = ["0", "56", "150"].map((b) => at(b).phraseB)
    expect(new Set(phrases).size).toBe(3)
    for (const p of phrases) expect(p).not.toBe("")
    expect(textOf(at("56")).replaceAll(NBSP, " ")).toContain(`poziomowi ${phrases[1]} klasy`)
  })

  it("leaves out optional A and J when they are empty", () => {
    const r = dkcpCaseResult(data, caseOf("pdj-02"), TODAY, (f) => { const { A: _a, J: _j, ...rest } = f.answers; return { ...f, answers: rest } })
    const text = textOf(r).replaceAll(NBSP, " ")
    expect(text).not.toContain("poziom znajomości liter")
    expect(text).not.toContain("Czytaniu głośnemu towarzyszą")
    expect(text).not.toMatch(/\.\s*\./)
    expect(text).not.toContain("undefined")
  })
})

describe("DKCP answer screen", () => {
  const step = () => {
    const fill = dkcpCaseFill(data, caseOf("pdj-01"), TODAY)
    const m = checkToolMetric(data, fill.metric, TODAY, 1)
    if (!m.ok) throw new Error(JSON.stringify(m.errors))
    return { st: dkcpStep(data, m.demographics), fill }
  }

  it("has items A–W with A and J optional", () => {
    const { st } = step()
    expect(st.items.map((i) => i.id).join("")).toBe("ABCDEFGHIJKLMNOPRSTUW")
    expect(st.items.filter((i) => !i.required).map((i) => i.id)).toEqual(["A", "J"])
  })

  it("option 1 of C excludes the others and back, from the definition", () => {
    const C = step().st.items.find((i) => i.id === "C") as MultiChoiceItem
    expect(optionDisabled(C, ["1"], "2")).toBe(true)
    expect(optionDisabled(C, ["3"], "1")).toBe(true)
    expect(toggle(C, ["1"], "2", true)).toEqual(["1"])
    const J = step().st.items.find((i) => i.id === "J") as MultiChoiceItem
    expect(optionDisabled(J, ["1"], "2")).toBe(false)
  })

  it("checks DALEJ: empty, incomplete, B out of range, ok", () => {
    const { st, fill } = step()
    expect(checkDkcpStep(st, {}).status).toBe("empty")
    expect(checkDkcpStep(st, { A: "1" }).status).toBe("incomplete")
    expect(checkDkcpStep(st, { ...fill.answers, B: "151" }).status).toBe("out-of-range")
    expect(checkDkcpStep(st, { ...fill.answers, B: "12,0" }).status).toBe("ok")
    const B = st.items.find((i) => i.id === "B")!
    expect(dkcpNumberError(B, "151")).toBe("Wartość poza dopuszczalnym zakresem (0–150).")
    expect(dkcpNumberError(B, "−3")).toBe("Wartość poza dopuszczalnym zakresem (0–150).")
    expect(dkcpNumberError(B, "12,5")).toBe("Wpisz liczbę całkowitą od 0 do 150.")
    expect(dkcpNumberError(B, "", true)).toBe("To pole jest wymagane.")
    expect(dkcpNumberError(B, "150")).toBe("")
  })
})

describe("DKCP stored result", () => {
  it("keeps no first name, birth date or examiner", async () => {
    const { storedDkcpResult } = await import("@/lib/dkcp")
    const r = storedDkcpResult(data, dkcpCaseResult(data, caseOf("pdj-02"), TODAY))
    const cells = ok(r).report.header.flat()
    expect(cells.filter((c) => c.blank).map((c) => c.label)).toEqual(["Imię:", "Diagnosta", "Data urodzenia:"])
    expect(cells.find((c) => c.label === "Data badania:")?.value).toBe("09.12.2026")
  })
})

describe("DKCP dictionary corrections", () => {
  it("are still needed: the synced data have the typo, the loaded dictionary has the correct text", async () => {
    const raw = (await import("@/data/tools/pdj.json")).default as { dictionary: Record<string, { female: string; male: string }> }
    for (const c of DICTIONARY_CORRECTIONS.pdj) {
      expect([raw.dictionary[c.key].female, raw.dictionary[c.key].male]).toContain(c.from) // fails once the app is fixed: drop the correction
      expect(data.dictionary[c.key]).toEqual({ female: c.to, male: c.to })
    }
  })
})
