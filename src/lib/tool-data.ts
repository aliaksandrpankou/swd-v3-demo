// The published tool versions of the app (src/data/tools/*.json, copied by `npm run sync:app`) read through
// the app's own domain code. The JSON files are loaded with dynamic import() so the gate and the tools list
// do not wait for ~2.5 MB of B3/6 data.
//
// The report renderer mirrors pracownia/server/tools/case-runner.ts
// (it lives outside domain/, so it is not synced).

import { parseReferenceCase, runCases, type CaseOutcome, type ReferenceCase, type ReportRenderer } from "@/domain/cases"
import { buildReport, type Dictionary, type ReportAnswer } from "@/domain/report"
import type { CalculationTables } from "@/domain/scoring"
import { parseToolDefinition, type ToolDefinition } from "@/domain/tool-definition"

export type ToolSlug = "b3-6" | "pdj"

/** The prototype's tool key (route, codes) → the slug of the app's data. DKCP is `pdj` in the app; not renamed. */
export const SLUG_OF: Record<string, ToolSlug> = { b36: "b3-6", dkcp: "pdj" }

export interface ToolData {
  readonly slug: ToolSlug
  readonly definition: ToolDefinition
  readonly tables: CalculationTables
  readonly dictionary: Dictionary
  readonly cases: readonly ReferenceCase[]
}

interface RawToolVersion {
  readonly slug: string
  readonly definition: unknown
  readonly tables: CalculationTables
  readonly dictionary: Dictionary | null
  readonly cases: readonly unknown[]
}

// A glob instead of fixed imports: a checkout without the files still type-checks and builds, and the
// prototype says the data are missing.
const files = import.meta.glob<{ default: unknown }>("../data/tools/*.json")
const loaderOf = (slug: ToolSlug) => files[`../data/tools/${slug}.json`]

/** True when the tool's data were synced into this checkout (`npm run sync:app`). */
export const hasToolData = (slug: ToolSlug): boolean => loaderOf(slug) !== undefined

/** Parses a published version; throws on data the domain rejects (the files are the app's, so that is a sync problem). */
export function toToolData(slug: ToolSlug, raw: unknown): ToolData {
  const version = raw as RawToolVersion
  const parsed = parseToolDefinition(version.definition)
  if (!parsed.ok) throw new Error(`${slug}: invalid definition: ${JSON.stringify(parsed.errors)}`)
  const cases = version.cases.map((value, index) => {
    const result = parseReferenceCase(value)
    if (!result.ok) throw new Error(`${slug}: case ${index + 1}: ${result.errors.join("; ")}`)
    return result.case
  })
  return { slug, definition: parsed.definition, tables: version.tables, dictionary: correctDictionary(slug, version.dictionary ?? {}), cases }
}

export interface DictionaryCorrection { readonly key: string; readonly from: string; readonly to: string }

/**
 * Typos of the client's dictionary corrected in the prototype only: the synced file stays as the app
 * publishes it (`npm run sync:app` reproduces it), the correction is applied when it is loaded.
 * F4 "głoskując częśc słów" is a typo, the correct Polish is "część słów" (decided 09.12.2026); the
 * calculator, and so pdj-01 and pdj-02, already read it so. A correction whose text is no longer in the
 * data does nothing; src/lib/dkcp.test.ts then fails, so it is removed once the app's data are fixed.
 */
export const DICTIONARY_CORRECTIONS: Record<ToolSlug, readonly DictionaryCorrection[]> = {
  "b3-6": [],
  pdj: [{ key: "F4", from: "głoskując częśc słów", to: "głoskując część słów" }],
}

function correctDictionary(slug: ToolSlug, dictionary: Dictionary): Dictionary {
  const out: Record<string, Dictionary[string]> = { ...dictionary }
  for (const { key, from, to } of DICTIONARY_CORRECTIONS[slug]) {
    const texts = out[key]
    if (!texts) continue
    out[key] = { ...texts, female: texts.female === from ? to : texts.female, male: texts.male === from ? to : texts.male }
  }
  return out
}

const cache = new Map<ToolSlug, Promise<ToolData>>()

export function loadToolData(slug: ToolSlug): Promise<ToolData> {
  let pending = cache.get(slug)
  if (!pending) {
    const loader = loaderOf(slug)
    pending = loader
      ? loader().then((module) => toToolData(slug, module.default))
      : Promise.reject(new Error(`${slug}: brak danych testu w tej kopii (npm run sync:app)`))
    pending.catch(() => cache.delete(slug))
    cache.set(slug, pending)
  }
  return pending
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

/** The case's report text from the definition's template; a report that cannot be built becomes the received text. */
export const renderReport: ReportRenderer = ({ definition, dictionary, input, result }) => {
  try {
    if (input.sex !== "Kobieta" && input.sex !== "Mężczyzna") throw new Error("Przykład nie ma pola sex (Kobieta lub Mężczyzna).")
    if (!isRecord(input.answers)) throw new Error("Przykład nie ma pola answers z odpowiedziami do tekstu raportu.")
    return buildReport(definition, dictionary, result, {
      sex: input.sex === "Kobieta" ? "female" : "male",
      answers: input.answers as Record<string, ReportAnswer>,
    }).paragraphs.join("\n\n")
  } catch (error) {
    return `Nie udało się zbudować raportu: ${error instanceof Error ? error.message : String(error)}`
  }
}

/** Runs every reference case of the tool exactly as the app's admin does. */
export function runToolCases(data: ToolData): CaseOutcome[] {
  return runCases(data.definition, data.tables, data.dictionary, [...data.cases], { renderReport })
}
