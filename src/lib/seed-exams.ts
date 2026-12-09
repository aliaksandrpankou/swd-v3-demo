// Demonstration examinations of B3/6: one per reference case, run through the same domain code as the portal.
import { CODES, EXAMS, bump, todayISO } from "@/lib/model"
import { caseFill, checkB36Metric, completeB36 } from "@/lib/b36"
import { onToolData } from "@/lib/use-tool-data"

onToolData("b3-6", (data) => {
  data.cases.forEach((c, i) => {
    const code = CODES.find((x) => x.tool === "b36" && !x.test && !x.used)
    if (!code) return
    const fill = caseFill(data.definition, c, todayISO())
    const metric = { birthDate: fill.birthDate, examinationDate: fill.examinationDate, sex: fill.sex, residence: "city", fatherEducation: "secondary", motherEducation: "higher", priorExam: "no", examiner: "Jan Testowy" }
    const m = checkB36Metric(data, metric, todayISO(), 1)
    if (!m.ok) return
    // A case value the definition does not offer (b36-07: "Przerwy w badaniu" = 2) leaves the behaviour step
    // incomplete, which the app refuses: such a case is seeded with that step skipped.
    const obsIds = new Set(data.definition.form.steps[0].fields.map((f) => f.id))
    const skipObs = fill.notOffered.length > 0
    const values = skipObs ? Object.fromEntries(Object.entries(fill.values).filter(([k]) => !obsIds.has(k))) : fill.values
    const result = completeB36(data, m.demographics, m.details, values, code.code)
    const d = new Date(); d.setDate(d.getDate() - (i * 3 + 1)); const date = d.toISOString().slice(0, 10)
    const id = "E" + (100 + i)
    code.used = { date, exam: id }
    const age = m.demographics.age
    const raw = result.ok ? Object.fromEntries(result.tests.filter((t) => !result.inactive.has("ws_" + t.id)).map((t) => [t.id, result.values["ws_" + t.id]])) : {}
    // Stored as the portal stores it: without the fields marked "tylko do wydruku" (examiner, prior examination).
    const { examiner: _e, priorExam: _p, ...stored } = metric
    EXAMS.push({ id, tool: "b36", ver: 1, code: code.code, test: false, date, age: `${age.years};${age.months}`, months: age.years * 12 + age.months, sex: fill.sex, metric: stored, raw, result, example: c.id, skipObs })
  })
  bump()
})
