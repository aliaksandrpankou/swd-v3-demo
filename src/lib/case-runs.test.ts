import { beforeAll, describe, expect, it } from "vitest"
import { loadToolData, type ToolData } from "@/lib/tool-data"
import { caseMeta, runCaseRows, textDifference } from "@/lib/case-runs"

// The admin's "Przypadki testowe" and the publish check: what a version's data give, and what a spoiled
// copy of them (a draft whose norm or dictionary was changed) reports.
const TODAY = "2026-12-09"
let b36: ToolData, pdj: ToolData
beforeAll(async () => { [b36, pdj] = await Promise.all([loadToolData("b3-6"), loadToolData("pdj")]) })

/** A draft's copy with one change, as SWD.draft(...) in the browser gives it. */
function spoiled(data: ToolData, change: (copy: { tables: any; dictionary: any }) => void): ToolData { // eslint-disable-line @typescript-eslint/no-explicit-any
  const copy = structuredClone(data)
  change(copy as never)
  return copy
}

describe("cases run of the published versions", () => {
  it("B3/6: 10/10, each row with its age, norm group and four expected areas", () => {
    const run = runCaseRows(b36, TODAY)
    expect([run.ok, run.total, run.passed]).toEqual([10, 10, true])
    expect(run.rows[0]).toMatchObject({ id: "b36-01", meta: "wiek 3;1 · M", group: "3;0–3;2", ok: true, diffs: [] })
    expect(run.rows.every((r) => r.areas.length === 4)).toBe(true)
  })

  it("DKCP: 8/8 on the whole report text", () => {
    const run = runCaseRows(pdj, TODAY)
    expect([run.ok, run.total, run.passed]).toEqual([8, 8, true])
    expect(run.rows.every((r) => r.group === null && r.areas.length === 0)).toBe(true)
  })
})

describe("a spoiled draft", () => {
  it("B3/6: one changed norm value fails the cases that use it, naming the indicator and both values", () => {
    // The row b36-01 (3;1, group g36-38) reads for its raw score of test 1.
    const score = (b36.cases[0].input.raw as Record<string, number>)["1. Rysowanie"]
    const find = (d: ToolData) => d.tables.norm.T1.rows.find((r) => r.key.ageGroup === "g36-38" && r.score === score)!
    const sten = find(b36).values.sten
    const draft = spoiled(b36, (d) => { (find(d as never).values as Record<string, number>).sten = sten === 10 ? 9 : sten + 1 })
    expect(find(b36).values.sten).toBe(sten)
    const run = runCaseRows(draft, TODAY)
    expect(run.passed).toBe(false)
    const failed = run.rows.filter((r) => !r.ok)
    expect(failed.length).toBeGreaterThan(0)
    expect(failed.flatMap((r) => r.diffs).some((d) => /^1\. Rysowanie: otrzymano \d+, oczekiwano \d+$/.test(d))).toBe(true)
  })

  it("DKCP: a changed dictionary text fails with the place the text parts", () => {
    const draft = spoiled(pdj, (d) => { for (const t of Object.values(d.dictionary) as { male: string }[]) t.male = t.male.replace(/a/, "ą") })
    const run = runCaseRows(draft, TODAY)
    expect(run.passed).toBe(false)
    const male = run.rows.find((r) => r.id === "pdj-01")!
    expect(male.ok).toBe(false)
    expect(male.diffs[0]).toMatch(/^Tekst raportu różni się od znaku \d+: oczekiwano „.+”, otrzymano „.+”$/s)
  })
})

describe("textDifference", () => {
  it("gives the first differing character with up to 40 characters on each side", () => {
    const head = "x".repeat(100)
    const t = textDifference(`${head}kot${head}`, `${head}pies${head}`)!
    expect(t.at).toBe(100)
    expect(t.expected).toBe(`…${"x".repeat(40)}kot${"x".repeat(37)}…`)
    expect(t.received).toBe(`…${"x".repeat(40)}pies${"x".repeat(36)}…`)
  })
  it("ignores what normalisation ignores (spaces, non-breaking spaces)", () => {
    expect(textDifference("Ala  ma kota", "Ala ma kota")).toBeNull()
  })
})

describe("labels of „Wypełnij przykładem”", () => {
  it("DKCP cases get an invented age inside the tool's range", () => {
    for (const c of pdj.cases) expect(caseMeta(pdj, c, TODAY).meta).toMatch(/^wiek (7|8|9|1[0-5]);\d+ · [KM]$/)
  })
})
