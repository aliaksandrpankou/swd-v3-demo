import { describe, expect, it } from "vitest"
import { loadToolData, runToolCases, type ToolSlug } from "@/lib/tool-data"

// The app's published versions (src/data/tools) through the app's domain code (src/domain):
// every reference case must match, B3/6 on the scores and DKCP on the whole report text.
const EXPECTED: Record<ToolSlug, number> = { "b3-6": 10, pdj: 8 }

describe.each(Object.entries(EXPECTED) as [ToolSlug, number][])("%s reference cases", (slug, count) => {
  it(`${count}/${count} match`, async () => {
    const data = await loadToolData(slug)
    expect(data.cases).toHaveLength(count)
    if (slug === "pdj") expect(data.cases.every((c) => "text" in c.expected)).toBe(true)
    const outcomes = runToolCases(data)
    expect(outcomes.filter((o) => o.status !== "match")).toEqual([])
    expect(outcomes).toHaveLength(count)
  })
})
