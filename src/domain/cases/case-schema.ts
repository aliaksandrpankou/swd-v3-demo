// A reference case: the format of tests/fixtures/*/cases/*.json (see the README next to the fixtures).
// `source`, `adjustments`, `calculatorText` and `notes` are for people and never take part in comparison.

import { z } from "zod";

export const referenceCaseSchema = z.strictObject({
  id: z.string().min(1),
  tool: z.string().min(1),
  /** Tool-specific input: `sex`, the dates and groups of answers keyed by field (`caseKey` or `id`). */
  input: z.record(z.string(), z.unknown()),
  /** The expected results. Only the keys present here are checked. */
  expected: z.record(z.string(), z.unknown()),
  source: z.string().optional(),
  adjustments: z.array(z.string()).optional(),
  calculatorText: z.string().optional(),
  notes: z.array(z.string()).optional(),
});

export type ReferenceCase = z.infer<typeof referenceCaseSchema>;

export type CaseParseResult =
  | { readonly ok: true; readonly case: ReferenceCase }
  | { readonly ok: false; readonly errors: readonly string[] };

/** Reads one parsed JSON document as a reference case; the errors name the offending path. */
export function parseReferenceCase(value: unknown): CaseParseResult {
  const parsed = referenceCaseSchema.safeParse(value);
  if (parsed.success) return { ok: true, case: parsed.data };
  return { ok: false, errors: parsed.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`) };
}
